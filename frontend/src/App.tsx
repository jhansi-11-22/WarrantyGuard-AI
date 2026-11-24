
import { useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Download,
  FileSpreadsheet,
  LayoutDashboard,
  Menu,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  UploadCloud,
  X,
  Brain,
  Building2,
  Lightbulb,
  FileText,
  RefreshCw,
} from "lucide-react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import "./index.css";

const API = "https://warrantyguard-ai-api.onrender.com";

type Claim = {
  Claim_ID?: string;
  Dealer?: string;
  Isolation_Forest_Status?: string;
  Isolation_Forest_Score?: number;
  Autoencoder_Error?: number;
  Autoencoder_Status?: string;
  Risk_Status?: string;
  [key: string]: unknown;
};

type Summary = {
  total_claims?: number;
  total?: number;
  normal_claims?: number;
  anomalies?: number;
  anomaly_count?: number;
  anomaly_percentage?: number;
  [key: string]: unknown;
};

type NavigationItem = {
  id: string;
  label: string;
  icon: React.ElementType;
};

const navigation: NavigationItem[] = [
  { id: "dashboard", label: "Overview", icon: LayoutDashboard },
  { id: "upload", label: "Claim Analysis", icon: UploadCloud },
  { id: "results", label: "Predictions", icon: BarChart3 },
  { id: "dealers", label: "Dealer Intelligence", icon: Building2 },
  { id: "insights", label: "AI Insights", icon: Brain },
  { id: "investigations", label: "Investigation Center", icon: ClipboardList },
  { id: "reports", label: "Reports", icon: FileText },
];

const COLORS = ["#F5FF00", "#FF3B30"];

function App() {
  const [dark, setDark] = useState(() => {
    return localStorage.getItem("warrantyguard-theme") == "dark";
  });

  const [activeSection, setActiveSection] = useState("dashboard");
  const [menuOpen, setMenuOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [results, setResults] = useState<Claim[]>([]);
  const [summary, setSummary] = useState<Summary>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [investigationNotes, setInvestigationNotes] = useState<Record<string, string>>({});
  const [investigationStatus, setInvestigationStatus] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    localStorage.setItem("warrantyguard-theme", dark ? "dark" : "light");
  }, [dark]);

  const goToSection = (id: string) => {
    setActiveSection(id);
    setMenuOpen(false);
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const totalClaims =
    Number(summary.total_claims ?? summary.total ?? results.length) || 0;

  const anomalyCount =
    Number(
      summary.anomalies ??
      summary.anomaly_count ??
      results.filter((claim) => isAnomaly(claim)).length
    ) || 0;

  const normalCount = Math.max(totalClaims - anomalyCount, 0);

  const anomalyPercentage =
    totalClaims > 0 ? (anomalyCount / totalClaims) * 100 : 0;

  const filteredResults = useMemo(() => {
    return results.filter((claim) => {
      const claimId = String(claim.Claim_ID ?? "").toLowerCase();
      const matchesSearch = claimId.includes(search.toLowerCase());

      const status = isAnomaly(claim) ? "Anomaly" : "Normal";
      const matchesFilter = filter === "All" || status === filter;

      return matchesSearch && matchesFilter;
    });
  }, [results, search, filter]);

  const pieData = [
    { name: "Normal", value: normalCount },
    { name: "Anomaly", value: anomalyCount },
  ];

  const dealerData = useMemo(() => {
  const dealerMap: Record<
    string,
    { dealer: string; total: number; anomalies: number; normal: number }
  > = {};

  results.forEach((claim) => {
    const dealer = String(claim.Dealer ?? "").trim() || "Unknown";

    if (!dealerMap[dealer]) {
      dealerMap[dealer] = {
        dealer,
        total: 0,
        anomalies: 0,
        normal: 0,
      };
    }

    dealerMap[dealer].total += 1;

    if (isAnomaly(claim)) {
      dealerMap[dealer].anomalies += 1;
    } else {
      dealerMap[dealer].normal += 1;
    }
  });

  return Object.values(dealerMap)
    .map((item) => ({
      ...item,
      anomalyRate:
        item.total > 0
          ? Number(((item.anomalies / item.total) * 100).toFixed(2))
          : 0,
    }))
    .sort((a, b) => b.anomalyRate - a.anomalyRate);
}, [results]);

  function isAnomaly(claim: Claim) {
    return (
      String(claim.Risk_Status ?? "").toLowerCase().includes("anomaly") ||
      String(claim.Isolation_Forest_Status ?? "").toLowerCase() === "anomaly" ||
      String(claim.Autoencoder_Status ?? "").toLowerCase() === "anomaly"
    );
  }

  const handleFileChange = (selectedFile?: File) => {
    if (!selectedFile) return;

    if (!selectedFile.name.toLowerCase().endsWith(".csv")) {
      setError("Please upload a CSV file.");
      setFile(null);
      return;
    }

    setFile(selectedFile);
    setError("");
  };

  const analyzeClaims = async () => {
    if (!file) {
      setError("Please select a CSV file first.");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    try {
      setLoading(true);
      setError("");

      const response = await axios.post(`${API}/predict`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      const data = response.data;
      const returnedResults = Array.isArray(data.results) ? data.results : [];

      setResults(returnedResults);
      setSummary(data.summary ?? {});
      setSearch("");
      setFilter("All");
      setActiveSection("results");
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(
          err.response?.data?.detail ||
          err.message ||
          "Could not connect to the prediction API."
        );
      } else {
        setError("Something went wrong while analyzing the claims.");
      }
    } finally {
      setLoading(false);
    }
  };

  const downloadReport = async () => {
    try {
      const response = await axios.get(`${API}/download`, {
        responseType: "blob",
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "WarrantyGuard_Predictions.csv");
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setError("Unable to download the report. Analyze a CSV file first.");
    }
  };

  const downloadTemplate = () => {
    const headers = [
      "Claim_ID",
      "Vehicle_ID",
      "Model",
      "Variant",
      "Fuel_Type",
      "Manufacturing_Plant",
      "Supplier",
      "Manufacturing_Date",
      "Purchase_Date",
      "Warranty_Start_Date",
      "Warranty_End_Date",
      "Claim_Date",
      "Vehicle_Age_Months",
      "Mileage_at_Claim_Km",
      "State",
      "Region",
      "Dealer",
      "Service_Center",
      "Component",
      "Failure_Reason",
      "Repair_Type",
      "Repeat_Claim",
      "Customer_Type",
    ];

    const csv = headers.join(",") + "\n";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "WarrantyGuard_CSV_Template.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const pageTitle =
    navigation.find((item) => item.id === activeSection)?.label ?? "Overview";

  const flaggedClaims = results.filter(isAnomaly);

  return (
    <div className={dark ? "app dark" : "app light"}>
      {menuOpen && (
        <button
          className="mobile-overlay"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-icon">
            <ShieldCheck size={25} />
          </div>
          <div>
            <h2>WarrantyGuard</h2>
            <span>AI CLAIM INTELLIGENCE</span>
          </div>
          <button
            className="close-menu"
            onClick={() => setMenuOpen(false)}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <div className="nav-label">WORKSPACE</div>

        <nav className="navigation">
          {navigation.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`nav-item ${activeSection === item.id ? "active" : ""}`}
                onClick={() => goToSection(item.id)}
                aria-current={activeSection === item.id ? "page" : undefined}
              >
                <Icon size={19} />
                <span>{item.label}</span>
                {activeSection === item.id && <ChevronRight size={16} />}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="system-status">
            <span className="status-dot" />
            <div>
              <strong>System Status</strong>
              <small>AI engine ready</small>
            </div>
          </div>
          <p>WarrantyGuard AI · v1.0</p>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="menu-button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={22} />
            </button>
            <div>
              <span className="breadcrumb">WORKSPACE /</span>
              <h1>{pageTitle}</h1>
            </div>
          </div>

          <div className="topbar-actions">
            <span className="api-status">
              <span className="status-dot" />
              API Connected
            </span>
            <button
              className="theme-button"
              onClick={() => setDark(prev => !prev)}
              aria-label="Toggle theme"
              title="Toggle light/dark mode"
            >
              {dark ? <Sun size={19} /> : <Moon size={19} />}
            </button>
          </div>
        </header>

        <div className="content">
          {error && (
            <div className="error-banner">
              <AlertTriangle size={18} />
              <span>{String(error)}</span>
              <button onClick={() => setError("")} aria-label="Dismiss error">
                <X size={17} />
              </button>
            </div>
          )}

          {activeSection === "dashboard" && (
            <section className="page-section">
              <div className="welcome-row">
                <div>
                  <p className="eyebrow">WARRANTY CLAIM MONITORING</p>
                  <h2>Welcome to WarrantyGuard AI</h2>
                  <p className="muted">
                    Monitor warranty claims and identify unusual claim patterns.
                  </p>
                </div>
                <button className="primary-button" onClick={() => goToSection("upload")}>
                  <UploadCloud size={17} /> Analyze Claims
                </button>
              </div>

              <div className="stats-grid">
                <StatCard
                  icon={<FileSpreadsheet />}
                  label="Total Claims"
                  value={totalClaims.toLocaleString()}
                  detail="Claims analyzed"
                />
                <StatCard
                  icon={<CheckCircle2 />}
                  label="Normal Claims"
                  value={normalCount.toLocaleString()}
                  detail="No anomaly flag"
                />
                <StatCard
                  icon={<AlertTriangle />}
                  label="Flagged Claims"
                  value={anomalyCount.toLocaleString()}
                  detail="Require review"
                  alert
                />
                <StatCard
                  icon={<Activity />}
                  label="Anomaly Rate"
                  value={`${anomalyPercentage.toFixed(2)}%`}
                  detail="Of analyzed claims"
                />
              </div>

              <div className="dashboard-grid">
                <div className="panel chart-panel">
                  <PanelHeading
                    title="Claim Distribution"
                    subtitle="Normal claims compared with flagged claims"
                  />
                  {totalClaims > 0 ? (
                    <div className="pie-wrap">
                      <ResponsiveContainer width="100%" height={270}>
                        <PieChart>
                          <Pie
                            data={pieData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={72}
                            outerRadius={105}
                            paddingAngle={4}
                          >
                            {pieData.map((entry, index) => (
                              <Cell key={entry.name} fill={COLORS[index]} />
                            ))}
                          </Pie>
                          <Tooltip />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <EmptyState message="Upload a claims CSV to view the distribution." />
                  )}
                </div>

                <div className="panel model-panel">
                  <PanelHeading
                    title="AI Model Overview"
                    subtitle="Anomaly detection components"
                  />
                  <ModelStatus
                    icon={<Activity />}
                    title="Isolation Forest"
                    description="Detects unusual claim patterns"
                  />
                  <ModelStatus
                    icon={<Brain />}
                    title="Autoencoder"
                    description="Identifies reconstruction deviations"
                  />
                  <div className="model-note">
                    <Lightbulb size={18} />
                    <p>
                      Anomaly flags are investigation signals, not proof of
                      fraudulent claims.
                    </p>
                  </div>
                </div>
              </div>

              <div className="panel quick-panel">
                <PanelHeading
                  title="Quick Actions"
                  subtitle="Continue working with your claim data"
                />
                <div className="quick-actions">
                  <QuickAction
                    icon={<UploadCloud />}
                    title="Upload Claims"
                    description="Submit a warranty claims CSV"
                    onClick={() => goToSection("upload")}
                  />
                  <QuickAction
                    icon={<BarChart3 />}
                    title="View Predictions"
                    description="Review model predictions"
                    onClick={() => goToSection("results")}
                  />
                  <QuickAction
                    icon={<Download />}
                    title="Download Report"
                    description="Export the latest prediction results"
                    onClick={downloadReport}
                  />
                </div>
              </div>
            </section>
          )}

          {activeSection === "upload" && (
            <section className="page-section">
              <PageIntro
                eyebrow="DATA INPUT"
                title="Analyze Warranty Claims"
                description="Upload your warranty claims dataset to run anomaly detection."
              />

              <div className="panel upload-panel">
                <div
                  className="drop-zone"
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    handleFileChange(event.dataTransfer.files?.[0]);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      fileInputRef.current?.click();
                    }
                  }}
                >
                  <div className="upload-icon">
                    <UploadCloud size={32} />
                  </div>
                  <h3>Upload your CSV file</h3>
                  <p>Drag and drop your file here, or click to browse</p>
                  <span className="file-format">CSV files only</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    hidden
                    onChange={(event) =>
                      handleFileChange(event.target.files?.[0])
                    }
                  />
                </div>

                {file && (
                  <div className="selected-file">
                    <FileSpreadsheet size={20} />
                    <div>
                      <strong>{file.name}</strong>
                      <small>{(file.size / 1024).toFixed(1)} KB</small>
                    </div>
                    <button
                      className="icon-button"
                      onClick={() => setFile(null)}
                      aria-label="Remove selected file"
                    >
                      <X size={18} />
                    </button>
                  </div>
                )}

                <div className="upload-actions">
                  <button
                    className="primary-button"
                    onClick={analyzeClaims}
                    disabled={!file || loading}
                  >
                    {loading ? (
                      <>
                        <RefreshCw className="spin" size={17} />
                        Analyzing...
                      </>
                    ) : (
                      <>
                        <Activity size={17} />
                        Analyze Claims
                      </>
                    )}
                  </button>
                  <button className="secondary-button" onClick={downloadTemplate}>
                    <Download size={17} /> Download CSV Template
                  </button>
                </div>

                <div className="upload-tip">
                  <Lightbulb size={18} />
                  <p>
                    Use the expected dataset columns and date formats. The
                    template provides a starting point for your CSV.
                  </p>
                </div>
              </div>
            </section>
          )}

          {activeSection === "results" && (
            <section className="page-section">
              <PageIntro
                eyebrow="MODEL OUTPUT"
                title="Prediction Results"
                description="Search and review the anomaly detection results."
                action={
                  <button
                    className="primary-button"
                    onClick={downloadReport}
                    disabled={results.length === 0}
                  >
                    <Download size={17} /> Export CSV
                  </button>
                }
              />

              <div className="stats-grid compact-stats">
                <StatCard
                  icon={<FileSpreadsheet />}
                  label="Total Claims"
                  value={totalClaims.toLocaleString()}
                  detail="Analyzed"
                />
                <StatCard
                  icon={<CheckCircle2 />}
                  label="Normal"
                  value={normalCount.toLocaleString()}
                  detail="Not flagged"
                />
                <StatCard
                  icon={<AlertTriangle />}
                  label="Flagged"
                  value={anomalyCount.toLocaleString()}
                  detail="Review recommended"
                  alert
                />
              </div>

              <div className="panel table-panel">
                <div className="table-toolbar">
                  <div>
                    <h3>Claims Table</h3>
                    <p className="muted">Individual prediction records</p>
                  </div>
                  <div className="table-filters">
                    <div className="search-box">
                      <Search size={17} />
                      <input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search Claim ID..."
                      />
                    </div>
                    <select
                      value={filter}
                      onChange={(event) => setFilter(event.target.value)}
                    >
                      <option>All</option>
                      <option>Normal</option>
                      <option>Anomaly</option>
                    </select>
                  </div>
                </div>

                {filteredResults.length > 0 ? (
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Claim ID</th>
                          <th>Isolation Forest</th>
                          <th>Autoencoder</th>
                          <th>Risk Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredResults.map((claim, index) => (
                          <tr key={`${claim.Claim_ID ?? "claim"}-${index}`}>
                            <td>{String(claim.Claim_ID ?? "—")}</td>
                            <td>
                              <StatusBadge
                                status={String(
                                  claim.Isolation_Forest_Status ?? "Unavailable"
                                )}
                              />
                            </td>
                            <td>
                              <StatusBadge
                                status={String(
                                  claim.Autoencoder_Status ?? "Unavailable"
                                )}
                              />
                            </td>
                            <td>
                              <StatusBadge
                                status={String(
                                  claim.Risk_Status ??
                                  (isAnomaly(claim) ? "Anomaly" : "Normal")
                                )}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState
                    message={
                      results.length === 0
                        ? "No predictions yet. Upload a CSV file to begin."
                        : "No claims match your search or filter."
                    }
                  />
                )}
                <div className="table-footer">
                  Showing {filteredResults.length} of {results.length} records
                </div>
              </div>
            </section>
          )}

          {activeSection === "dealers" && (
  <section className="page-section">
    <PageIntro
      eyebrow="PERFORMANCE MONITORING"
      title="Dealer Intelligence"
      description="Compare dealer claim volumes and identify unusual claim patterns."
    />

    {dealerData.length > 0 ? (
      <>
        <div className="stats-grid">
          <StatCard
            icon={<Building2 />}
            label="Total Dealers"
            value={dealerData.length.toLocaleString()}
            detail="Dealers in analyzed data"
          />

          <StatCard
            icon={<FileSpreadsheet />}
            label="Total Claims"
            value={dealerData.reduce((sum, d) => sum + d.total, 0).toLocaleString()}
            detail="Across all dealers"
          />

          <StatCard
            icon={<AlertTriangle />}
            label="Flagged Claims"
            value={dealerData.reduce((sum, d) => sum + d.anomalies, 0).toLocaleString()}
            detail="Require further review"
            alert
          />

          <StatCard
            icon={<Activity />}
            label="Highest Dealer Rate"
            value={`${dealerData[0].anomalyRate}%`}
            detail={dealerData[0].dealer}
          />
        </div>

        <div className="panel" style={{ marginBottom: 20 }}>
          <PanelHeading
            title="Dealer Anomaly Rate"
            subtitle="Top 8 dealers ranked by percentage of flagged claims"
          />

          <ResponsiveContainer width="100%" height={350}>
            <BarChart
              data={dealerData.slice(0, 8)}
              margin={{ top: 20, right: 20, left: 5, bottom: 55 }}
            >
              <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
              <XAxis
                dataKey="dealer"
                angle={-25}
                textAnchor="end"
                interval={0}
                height={75}
              />
              <YAxis
                allowDecimals={false}
                unit="%"
              />
              <Tooltip formatter={(value) => [`${value}%`, "Anomaly Rate"]} />
              <Bar
                dataKey="anomalyRate"
                fill="#FF3B30"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="panel table-panel">
          <div className="table-toolbar">
            <div>
              <h3>Dealer Performance Ranking</h3>
              <p>Dealer-wise claim analysis and anomaly statistics</p>
            </div>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Dealer</th>
                  <th>Total Claims</th>
                  <th>Normal</th>
                  <th>Anomalies</th>
                  <th>Anomaly Rate</th>
                </tr>
              </thead>

              <tbody>
                {dealerData.map((dealer, index) => (
                  <tr key={dealer.dealer}>
                    <td>#{index + 1}</td>
                    <td><strong>{dealer.dealer}</strong></td>
                    <td>{dealer.total.toLocaleString()}</td>
                    <td>{dealer.normal.toLocaleString()}</td>
                    <td>
                      <StatusBadge status={String(dealer.anomalies)} />
                    </td>
                    <td>
                      <strong>{dealer.anomalyRate.toFixed(2)}%</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="table-footer">
            Showing {dealerData.length} dealers · Ranked by anomaly rate
          </div>
        </div>

        <div className="model-note">
          <Lightbulb size={18} />
          <p>
            Dealer anomaly rates are model-based investigation signals.
            They do not establish fraud or dealer misconduct.
          </p>
        </div>
      </>
    ) : (
      <div className="panel">
        <EmptyState
          message={
            results.length === 0
              ? "Upload and analyze your warranty claims CSV to generate dealer intelligence."
              : "Dealer information is missing. Ensure the backend returns the Dealer column and analyze the CSV again."
          }
        />
      </div>
    )}
  </section>
)}

          {activeSection === "insights" && (
            <section className="page-section">
              <PageIntro
                eyebrow="MODEL INTERPRETATION"
                title="AI Insights"
                description="A high-level view of the current anomaly detection output."
              />

              <div className="insight-grid">
                <div className="panel insight-card">
                  <div className="insight-icon yellow"><Brain /></div>
                  <h3>Isolation Forest</h3>
                  <p>
                    Identifies claims that differ from learned patterns in the
                    training data.
                  </p>
                  <strong>
                    {results.length
                      ? `${results.filter(
                          (claim) =>
                            String(claim.Isolation_Forest_Status).toLowerCase() ===
                            "anomaly"
                        ).length} flagged claims`
                      : "Awaiting data"}
                  </strong>
                </div>

                <div className="panel insight-card">
                  <div className="insight-icon red"><Activity /></div>
                  <h3>Autoencoder</h3>
                  <p>
                    Uses reconstruction error to identify claims that are
                    difficult for the model to reconstruct.
                  </p>
                  <strong>
                    {results.length
                      ? `${results.filter(
                          (claim) =>
                            String(claim.Autoencoder_Status).toLowerCase() ===
                            "anomaly"
                        ).length} flagged claims`
                      : "Awaiting data"}
                  </strong>
                </div>

                <div className="panel insight-card">
                  <div className="insight-icon green"><ShieldCheck /></div>
                  <h3>Combined Review</h3>
                  <p>
                    Use model outputs as signals to prioritize manual
                    investigation, not as proof of fraud.
                  </p>
                  <strong>
                    {results.length
                      ? `${anomalyCount} claims flagged`
                      : "Awaiting data"}
                  </strong>
                </div>
              </div>

              <div className="panel">
                <PanelHeading
                  title="Interpretation Guide"
                  subtitle="How to read the model results"
                />
                <ul className="guide-list">
                  <li><strong>Normal:</strong> The model did not flag the claim as unusual.</li>
                  <li><strong>Anomaly:</strong> The claim differs from learned patterns and may need review.</li>
                  <li><strong>Model disagreement:</strong> Different models may flag different claims.</li>
                  <li><strong>Important:</strong> Without verified fraud labels, these outputs cannot establish model accuracy or confirm fraud.</li>
                </ul>
              </div>
            </section>
          )}

          {activeSection === "investigations" && (
            <section className="page-section">
              <PageIntro
                eyebrow="MANUAL REVIEW"
                title="Investigation Center"
                description="Track follow-up status and notes for flagged claims."
              />

              {flaggedClaims.length > 0 ? (
                <div className="panel table-panel">
                  <div className="table-toolbar">
                    <div>
                      <h3>Flagged Claims Queue</h3>
                      <p className="muted">
                        {flaggedClaims.length} claims require review
                      </p>
                    </div>
                  </div>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Claim ID</th>
                          <th>Risk</th>
                          <th>Investigation Status</th>
                          <th>Investigation Notes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {flaggedClaims.map((claim, index) => {
                          const id = String(claim.Claim_ID ?? index);
                          return (
                            <tr key={id}>
                              <td>{id}</td>
                              <td><StatusBadge status="Anomaly" /></td>
                              <td>
                                <select
                                  value={investigationStatus[id] ?? "Pending"}
                                  onChange={(event) =>
                                    setInvestigationStatus((old) => ({
                                      ...old,
                                      [id]: event.target.value,
                                    }))
                                  }
                                >
                                  <option>Pending</option>
                                  <option>Under Review</option>
                                  <option>Resolved</option>
                                </select>
                              </td>
                              <td>
                                <input
                                  className="notes-input"
                                  value={investigationNotes[id] ?? ""}
                                  onChange={(event) =>
                                    setInvestigationNotes((old) => ({
                                      ...old,
                                      [id]: event.target.value,
                                    }))
                                  }
                                  placeholder="Add a note..."
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <p className="table-footer">
                    Investigation notes and statuses are currently stored only
                    in this browser session. They are not saved to the backend.
                  </p>
                </div>
              ) : (
                <div className="panel">
                  <EmptyState
                    message="No flagged claims available. Upload and analyze a dataset first."
                  />
                </div>
              )}
            </section>
          )}

          {activeSection === "reports" && (
            <section className="page-section">
              <PageIntro
                eyebrow="EXPORT CENTER"
                title="Reports"
                description="Download prediction results and prepare your dataset."
              />

              <div className="report-grid">
                <div className="panel report-card">
                  <div className="report-icon"><FileSpreadsheet /></div>
                  <h3>Prediction Report</h3>
                  <p>Export the latest claim prediction results as a CSV file.</p>
                  <button
                    className="primary-button"
                    onClick={downloadReport}
                    disabled={results.length === 0}
                  >
                    <Download size={17} /> Download CSV
                  </button>
                </div>

                <div className="panel report-card">
                  <div className="report-icon"><FileText /></div>
                  <h3>CSV Template</h3>
                  <p>Download a sample CSV header structure for claim uploads.</p>
                  <button className="secondary-button" onClick={downloadTemplate}>
                    <Download size={17} /> Download Template
                  </button>
                </div>
              </div>

              <div className="panel report-summary">
                <PanelHeading
                  title="Latest Analysis Summary"
                  subtitle="Current prediction session"
                />
                <div className="summary-row">
                  <span>Total claims analyzed</span>
                  <strong>{totalClaims.toLocaleString()}</strong>
                </div>
                <div className="summary-row">
                  <span>Normal claims</span>
                  <strong>{normalCount.toLocaleString()}</strong>
                </div>
                <div className="summary-row">
                  <span>Flagged claims</span>
                  <strong className="danger-text">{anomalyCount.toLocaleString()}</strong>
                </div>
                <div className="summary-row">
                  <span>Anomaly percentage</span>
                  <strong>{anomalyPercentage.toFixed(2)}%</strong>
                </div>
              </div>
            </section>
          )}
        </div>

        <footer className="footer">
          <span>WarrantyGuard AI</span>
          <span>Automotive Warranty Claim Anomaly Detection</span>
        </footer>
      </main>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  detail,
  alert = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  detail: string;
  alert?: boolean;
}) {
  return (
    <div className="panel stat-card">
      <div className={`stat-icon ${alert ? "alert-icon" : ""}`}>{icon}</div>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-detail">{detail}</div>
    </div>
  );
}

function PanelHeading({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <div className="panel-heading">
      <div>
        <h3>{title}</h3>
        <p>{subtitle}</p>
      </div>
    </div>
  );
}

function PageIntro({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="page-intro">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2>{title}</h2>
        <p className="muted">{description}</p>
      </div>
      {action}
    </div>
  );
}

function ModelStatus({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="model-status">
      <div className="model-icon">{icon}</div>
      <div>
        <strong>{title}</strong>
        <small>{description}</small>
      </div>
      <span className="ready-label">READY</span>
    </div>
  );
}

function QuickAction({
  icon,
  title,
  description,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button className="quick-action" onClick={onClick}>
      <div className="quick-icon">{icon}</div>
      <div>
        <strong>{title}</strong>
        <small>{description}</small>
      </div>
      <ChevronRight size={18} />
    </button>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="empty-state">
      <FileSpreadsheet size={30} />
      <p>{message}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const anomaly = status.toLowerCase().includes("anomaly");
  return (
    <span className={`status-badge ${anomaly ? "badge-anomaly" : "badge-normal"}`}>
      {status}
    </span>
  );
}

export default App;
