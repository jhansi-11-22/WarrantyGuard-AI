
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pathlib import Path
import pandas as pd
import numpy as np
import joblib
import tensorflow as tf
tf.config.threading.set_intra_op_parallelism_threads(1)
tf.config.threading.set_inter_op_parallelism_threads(1)
import json

# =====================================
# PATHS AND CONFIGURATION
# =====================================

BASE_DIR = Path(__file__).resolve().parent.parent
MODEL_DIR = BASE_DIR / "models"
REPORT_DIR = BASE_DIR / "reports"

REPORT_DIR.mkdir(exist_ok=True)

RESULT_FILE = REPORT_DIR / "predictions_latest.csv"

# Set this only after confirming the threshold
# used in your model-training notebook.
AE_THRESHOLD = None

NUMERIC_FEATURES = [
    "Vehicle_Age_Months",
    "Mileage_at_Claim_Km",
    "Days_From_Manufacture_To_Purchase",
    "Days_From_Purchase_To_Claim",
    "Warranty_Remaining_Days",
    "Zero_Mileage_Flag",
    "Claim_Month",
    "Claim_Quarter",
    "Claim_DayOfWeek"
]

CATEGORICAL_FEATURES = [
    "Model",
    "Variant",
    "Fuel_Type",
    "Manufacturing_Plant",
    "Supplier",
    "State",
    "Region",
    "Dealer",
    "Service_Center",
    "Component",
    "Failure_Reason",
    "Repair_Type",
    "Customer_Type",
    "Repeat_Claim"
]

FEATURES = NUMERIC_FEATURES + CATEGORICAL_FEATURES

# =====================================
# LOAD TRAINED MODELS
# =====================================

preprocessor = joblib.load(
    MODEL_DIR / "isolation_preprocessor.pkl"
)

isolation_forest = joblib.load(
    MODEL_DIR / "isolation_forest.pkl"
)

autoencoder = tf.keras.models.load_model(
    MODEL_DIR / "autoencoder_model.keras",
    compile=False
)

# =====================================
# FASTAPI APPLICATION
# =====================================

app = FastAPI(
    title="WarrantyGuard AI",
    description="Automotive Warranty Claim Anomaly Detection System",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://warrantyguard-ai.netlify.app"
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"]
)

# =====================================
# FEATURE PREPARATION
# =====================================

def prepare_features(df):

    # Work with the uploaded DataFrame without copying it.

    # Convert date columns
    date_columns = [
        "Manufacturing_Date",
        "Purchase_Date",
        "Claim_Date",
        "Warranty_End_Date"
    ]

    for col in date_columns:
        if col in df.columns:
            df[col] = pd.to_datetime(
                df[col], errors="coerce"
            )

    # Derive date features if not already supplied
    if "Days_From_Manufacture_To_Purchase" not in df.columns:
        if not {"Manufacturing_Date", "Purchase_Date"}.issubset(df.columns):
            raise ValueError("Manufacturing_Date and Purchase_Date are required.")
        df["Days_From_Manufacture_To_Purchase"] = (
            df["Purchase_Date"] - df["Manufacturing_Date"]
        ).dt.days

    if "Days_From_Purchase_To_Claim" not in df.columns:
        if not {"Purchase_Date", "Claim_Date"}.issubset(df.columns):
            raise ValueError("Purchase_Date and Claim_Date are required.")
        df["Days_From_Purchase_To_Claim"] = (
            df["Claim_Date"] - df["Purchase_Date"]
        ).dt.days

    if "Warranty_Remaining_Days" not in df.columns:
        if not {"Warranty_End_Date", "Claim_Date"}.issubset(df.columns):
            raise ValueError("Warranty_End_Date and Claim_Date are required.")
        df["Warranty_Remaining_Days"] = (
            df["Warranty_End_Date"] - df["Claim_Date"]
        ).dt.days

    if "Zero_Mileage_Flag" not in df.columns:
        if "Mileage_at_Claim_Km" not in df.columns:
            raise ValueError("Mileage_at_Claim_Km is required.")
        df["Zero_Mileage_Flag"] = (
            pd.to_numeric(df["Mileage_at_Claim_Km"], errors="coerce") == 0
        ).astype(int)

    if "Claim_Month" not in df.columns:
        if "Claim_Date" not in df.columns:
            raise ValueError("Claim_Date is required.")
        df["Claim_Month"] = df["Claim_Date"].dt.month

    if "Claim_Quarter" not in df.columns:
        if "Claim_Date" not in df.columns:
            raise ValueError("Claim_Date is required.")
        df["Claim_Quarter"] = df["Claim_Date"].dt.quarter

    if "Claim_DayOfWeek" not in df.columns:
        if "Claim_Date" not in df.columns:
            raise ValueError("Claim_Date is required.")
        df["Claim_DayOfWeek"] = df["Claim_Date"].dt.dayofweek

    missing = [c for c in FEATURES if c not in df.columns]

    if missing:
        raise ValueError(
            "Missing required model features: " + ", ".join(missing)
        )

    X = df[FEATURES].copy()

    for col in NUMERIC_FEATURES:
        X[col] = pd.to_numeric(X[col], errors="coerce")

    return X


# =====================================
# HOME
# =====================================

@app.get("/")
def home():

    return {
        "project": "WarrantyGuard AI",
        "message": "Automotive Warranty Claim Anomaly Detection API",
        "status": "Running",
        "version": "1.0.0"
    }


# =====================================
# HEALTH CHECK
# =====================================

@app.get("/health")
def health():

    return {
        "status": "healthy",
        "isolation_forest": "loaded",
        "autoencoder": "loaded",
        "autoencoder_threshold_configured": AE_THRESHOLD is not None
    }


# =====================================
# CSV PREDICTION
# =====================================

@app.post("/predict")
async def predict(file: UploadFile = File(...)):

    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a CSV file."
        )

    try:
        df = pd.read_csv(file.file)

        if df.empty:
            raise ValueError("CSV contains no records.")

        
        X = prepare_features(df)

        # Process predictions in small batches
        BATCH_SIZE = 32

        if_predictions_list = []
        if_scores_list = []
        errors_list = []

        expected_dim = autoencoder.input_shape[-1]

        for start in range(0, len(X), BATCH_SIZE):

            end = min(start + BATCH_SIZE, len(X))

            X_batch = X.iloc[start:end]

            # Preprocessing
            X_processed = preprocessor.transform(X_batch)

            # Isolation Forest
            batch_predictions = isolation_forest.predict(X_processed)
            batch_scores = isolation_forest.decision_function(X_processed)

            # Convert only the current batch to dense format
            if hasattr(X_processed, "toarray"):
                X_dense = X_processed.toarray().astype(
                    np.float32, copy=False
                )
            else:
                X_dense = np.asarray(
                    X_processed, dtype=np.float32
                )

            if X_dense.shape[1] != expected_dim:
                raise ValueError(
                    f"Autoencoder expects {expected_dim} features, "
                    f"received {X_dense.shape[1]}."
                )

            # Autoencoder prediction
            reconstructed = autoencoder.predict(
                X_dense, batch_size=BATCH_SIZE, verbose=0
            )

            batch_errors = np.mean(
                np.square(X_dense - reconstructed),
                axis=1
            )

            if_predictions_list.append(batch_predictions)
            if_scores_list.append(batch_scores)
            errors_list.append(batch_errors)

            del X_processed, X_dense, reconstructed

        # Combine batch outputs
        if_predictions = np.concatenate(if_predictions_list)
        if_scores = np.concatenate(if_scores_list)
        errors = np.concatenate(errors_list)


        # Results
        results = pd.DataFrame()

        if "Claim_ID" in df.columns:
            results["Claim_ID"] = df["Claim_ID"]

        if "Dealer" in df.columns:
            results["Dealer"] = (
                df["Dealer"]
                .fillna("Unknown")
                .astype(str)
            )
        else:
            results["Dealer"] = "Unknown"
        results["Isolation_Forest_Status"] = np.where(
            if_predictions == -1, "Anomaly", "Normal"
        )

        results["Isolation_Forest_Score"] = np.round(
            if_scores, 6
        )

        results["Autoencoder_Error"] = np.round(
            errors, 6
        )

        if AE_THRESHOLD is not None:

            ae_predictions = errors > AE_THRESHOLD

            results["Autoencoder_Status"] = np.where(
                ae_predictions, "Anomaly", "Normal"
            )

            both = (if_predictions == -1) & ae_predictions
            one = (if_predictions == -1) | ae_predictions

            results["Risk_Status"] = np.select(
                [both, one],
                ["Detected by Both", "Detected by One Model"],
                default="Normal"
            )

        else:

            results["Autoencoder_Status"] = "Pending Calibration"

            results["Risk_Status"] = np.where(
                if_predictions == -1,
                "Flagged by Isolation Forest",
                "Normal"
            )

        # Save downloadable CSV
        results.to_csv(RESULT_FILE, index=False)

        # Statistics
        total = len(results)
        anomaly_count = int((if_predictions == -1).sum())

        summary = {
            "total_claims": total,
            "isolation_forest_anomalies": anomaly_count,
            "isolation_forest_normal": total - anomaly_count,
            "anomaly_percentage": round(
                anomaly_count / total * 100, 2
            ),
            "autoencoder_threshold_configured": (
                AE_THRESHOLD is not None
            ),
            "average_reconstruction_error": round(
                float(np.mean(errors)), 6
            ),
            "risk_distribution": {
                str(k): int(v)
                for k, v in results["Risk_Status"].value_counts().items()
            }
        }

        records = json.loads(
            results.to_json(orient="records")
        )

        return {
            "project": "WarrantyGuard AI",
            "message": "Prediction completed successfully",
            "summary": summary,
            "results": records
        }

    except Exception as e:

        raise HTTPException(
            status_code=400,
            detail=str(e)
        )


# =====================================
# DOWNLOAD RESULTS
# =====================================

@app.get("/download")
def download_results():

    if not RESULT_FILE.exists():
        raise HTTPException(
            status_code=404,
            detail="No prediction results available. Upload a CSV first."
        )

    return FileResponse(
        path=RESULT_FILE,
        filename="WarrantyGuard_Predictions.csv",
        media_type="text/csv"
    )
