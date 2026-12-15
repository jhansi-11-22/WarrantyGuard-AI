# WarrantyGuard AI
### Intelligent Automotive Warranty Claim Anomaly Detection

WarrantyGuard AI is a machine learning-based web application designed to analyze automotive warranty claims and identify unusual claim patterns. It combines unsupervised learning techniques with an interactive dashboard to help analysts examine potentially suspicious claims and prioritize them for further investigation.

The system supports human decision-making by providing data-driven anomaly indicators. It does not automatically confirm fraud or approve/reject warranty claims.

## Live Application

- **Frontend:** https://warrantyguard-ai.netlify.app/
- **Backend API:** https://warrantyguard-ai-api.onrender.com/
- **API Health Check:** https://warrantyguard-ai-api.onrender.com/health

## Key Features

- **CSV Upload and Analysis:** Upload automotive warranty claim datasets for analysis.
- **Data Preprocessing:** Handle missing values, transform categorical data, scale numerical features, and derive date-based features.
- **Anomaly Detection:** Use the Isolation Forest algorithm to identify unusual claim records.
- **Reconstruction Error Analysis:** Use an Autoencoder to calculate reconstruction errors.
- **Interactive Dashboard:** View claim analysis results and anomaly summaries.
- **Dealer Intelligence:** Explore dealer-level patterns and insights.
- **Investigation Workspace:** Examine flagged claims and maintain investigation notes.
- **Report Export:** Download analysis results for further examination.

## Machine Learning Approach

WarrantyGuard AI uses two unsupervised machine learning approaches:

### 1. Isolation Forest

Isolation Forest identifies unusual records by isolating observations that differ from typical data patterns.

- Algorithm: Isolation Forest
- Number of estimators: 200
- Contamination parameter: 0.02
- Random state: 42

The model assigns anomaly indicators to help identify claims that may require further investigation.

### 2. Autoencoder

An Autoencoder is a neural network trained to reconstruct input data. Reconstruction error is calculated by comparing the original input with its reconstructed output.

**Architecture:**

`238 → 128 → 64 → 32 → 64 → 128 → 238`

The reconstruction error provides an additional perspective for analyzing unusual claim patterns. The deployed application currently does not have a calibrated Autoencoder classification threshold, so its reconstruction error is not used as an active anomaly classification rule.

## Dataset and Preprocessing

The project uses an automotive warranty claim dataset containing approximately **24,811 records**.

The preprocessing pipeline includes:

- Handling missing numerical values using median imputation.
- Handling missing categorical values using most-frequent imputation.
- Scaling numerical features using StandardScaler.
- Encoding categorical features using OneHotEncoder.
- Extracting useful date-based features.

A selected set of 23 input features (9 numerical and 14 categorical) is transformed into 238 features for model processing.

## Application Workflow

1. Upload a warranty claim CSV file.
2. Validate and preprocess the uploaded data.
3. Transform the selected features into the required model input format.
4. Apply Isolation Forest for anomaly detection.
5. Calculate Autoencoder reconstruction errors.
6. Display analysis results through the web dashboard.
7. Review unusual claims and export results for further investigation.

## Technology Stack

| Component | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite, CSS |
| Backend | Python, FastAPI, Uvicorn |
| Machine Learning | Scikit-learn, TensorFlow, Keras |
| Data Processing | Pandas, NumPy |
| API Communication | Axios |
| Deployment | Netlify, Render |
| Version Control | Git, GitHub |

## System Architecture

```text
          User
           |
           v
    React Web Application
           |
           v
      Axios API Calls
           |
           v
      FastAPI Backend
           |
           v
   CSV Validation & Processing
           |
           v
     Feature Transformation
           |
           v
      Machine Learning
       /           \
      v             v
Isolation Forest  Autoencoder
      |             |
      v             v
Anomaly Results  Reconstruction
                  Errors
       \           /
        v         v
       Analysis Dashboard
              |
              v
     Investigation & Reports
```

## Running the Project Locally

### Prerequisites

Make sure the following are installed:

- Python 3.12
- Node.js and npm
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/jhansi-11-22/WarrantyGuard-AI.git
cd WarrantyGuard-AI
```

### 2. Set Up the Backend

Create and activate a virtual environment:

```powershell
python -m venv venv
venv\Scripts\activate
```

Install the required dependencies:

```bash
pip install -r requirements.txt
```

Start the FastAPI server:

```bash
uvicorn backend.main:app --reload
```

Backend URL: http://127.0.0.1:8000

API documentation: http://127.0.0.1:8000/docs

### 3. Set Up the Frontend

Open a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend URL: http://localhost:5173

Make sure the frontend API configuration points to the running backend.

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Check backend and model status |
| POST | `/predict` | Upload a CSV file and perform claim analysis |

Interactive API documentation is available at `/docs` when the backend is running.

## Deployment

The application is deployed using separate frontend and backend services.

- **Netlify:** Hosts the React frontend.
- **Render:** Hosts the FastAPI backend.

The frontend communicates with the deployed backend through API requests.

## Limitations

- Large CSV files require batch-wise processing to manage memory consumption in the free-tier deployment environment.
- Batch processing can increase the overall analysis time.
- The Autoencoder reconstruction error threshold is not yet calibrated for active anomaly classification in the deployed application.
- Investigation notes and statuses are session-local and are not permanently stored in a database.
- The dataset does not contain verified fraud labels; therefore, model accuracy and confirmed fraud detection cannot be established.
- Anomalies may represent legitimate unusual claims and require human verification.

## Future Enhancements

- Calibrate and optimize the Autoencoder threshold.
- Integrate a database for persistent claim records and investigation history.
- Introduce real-time warranty claim monitoring.
- Improve model evaluation using verified claim labels.
- Add advanced analytics and reporting capabilities.
- Improve cloud scalability to support larger datasets.

## Project Objective

WarrantyGuard AI demonstrates how unsupervised machine learning and full-stack web development can be combined to support automotive warranty claim analysis. By identifying unusual patterns and presenting them through an interactive workspace, the application aims to make claim investigation more structured and data-driven.

**Note:** WarrantyGuard AI is an anomaly-screening tool, not a fraud-verification or automated claim-decision system.
