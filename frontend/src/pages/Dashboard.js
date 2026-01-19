import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Target, Upload, LogOut, TrendingUp, Building2, FileText, Award, BarChart3, Brain, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function Dashboard({ user }) {
  const [readiness, setReadiness] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const token = localStorage.getItem("token");
    try {
      const [readinessRes, companiesRes, appsRes] = await Promise.all([
        fetch(`${API}/analytics/readiness`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API}/companies`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API}/applications/my`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      if (readinessRes.ok) {
        const data = await readinessRes.json();
        setReadiness(data);
      }

      if (companiesRes.ok) {
        const data = await companiesRes.json();
        setCompanies(data.slice(0, 6));
      }

      if (appsRes.ok) {
        const data = await appsRes.json();
        setApplications(data.slice(0, 3));
      }
    } catch (error) {
      toast.error("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    window.location.href = "/";
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#030014] flex items-center justify-center">
        <div className="text-2xl text-white">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#030014] text-white">
      {/* Navbar */}
      <nav className="border-b border-white/10 bg-black/20 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link to="/dashboard" className="flex items-center space-x-2">
              <Target className="w-8 h-8 text-[#00F0FF]" />
              <span className="text-2xl font-bold font-heading">Selectra</span>
            </Link>
            <div className="flex items-center space-x-6">
              <Link to="/dashboard" className="hover:text-[#00F0FF] transition-colors" data-testid="nav-dashboard-link">
                Dashboard
              </Link>
              <Link to="/companies" className="hover:text-[#00F0FF] transition-colors" data-testid="nav-companies-link">
                Companies
              </Link>
              <Link to="/applications" className="hover:text-[#00F0FF] transition-colors" data-testid="nav-applications-link">
                Applications
              </Link>
              <Link to="/analytics" className="hover:text-[#00F0FF] transition-colors" data-testid="nav-analytics-link">
                Analytics
              </Link>
              <Link to="/profile" className="hover:text-[#00F0FF] transition-colors" data-testid="nav-profile-link">
                Profile
              </Link>
              <Button
                onClick={handleLogout}
                variant="ghost"
                size="sm"
                className="text-white hover:bg-white/10"
                data-testid="nav-logout-btn"
              >
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Welcome Section */}
        <div className="mb-12">
          <h1 className="text-4xl font-bold font-heading mb-2">Welcome back, {user.name}!</h1>
          <p className="text-gray-400 text-lg">Track your progress and continue your placement preparation</p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 mb-12">
          {/* Readiness Score - Large Card */}
          <div className="md:col-span-4" data-testid="readiness-score-card">
            <div className="glass-card p-8 h-full">
              <h2 className="text-xl font-semibold mb-6">Your Readiness Score</h2>
              <div className="flex items-center justify-center">
                <div className="relative w-48 h-48">
                  <svg className="transform -rotate-90 w-48 h-48">
                    <circle
                      cx="96"
                      cy="96"
                      r="88"
                      stroke="rgba(255,255,255,0.1)"
                      strokeWidth="12"
                      fill="none"
                    />
                    <circle
                      cx="96"
                      cy="96"
                      r="88"
                      stroke="url(#gradient)"
                      strokeWidth="12"
                      fill="none"
                      strokeDasharray={`${2 * Math.PI * 88}`}
                      strokeDashoffset={`${2 * Math.PI * 88 * (1 - (readiness?.overall_score || 0) / 100)}`}
                      strokeLinecap="round"
                    />
                    <defs>
                      <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#00F0FF" />
                        <stop offset="100%" stopColor="#FF0080" />
                      </linearGradient>
                    </defs>
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center flex-col">
                    <span className="text-5xl font-bold gradient-text">{readiness?.overall_score || 0}</span>
                    <span className="text-gray-400 text-sm">out of 100</span>
                  </div>
                </div>
              </div>
              <div className="mt-6 space-y-3">
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-400">Resume Quality</span>
                    <span>{readiness?.resume_score || 0}%</span>
                  </div>
                  <Progress value={readiness?.resume_score || 0} className="h-2" />
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-400">Skill Completeness</span>
                    <span>{readiness?.skill_score || 0}%</span>
                  </div>
                  <Progress value={readiness?.skill_score || 0} className="h-2" />
                </div>
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-400">Interview Performance</span>
                    <span>{readiness?.interview_score || 0}%</span>
                  </div>
                  <Progress value={readiness?.interview_score || 0} className="h-2" />
                </div>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="md:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* AI Mock Interview - Featured Card */}
            <div className="glass-card p-6 hover:-translate-y-1 transition-transform cursor-pointer md:col-span-2 border border-[#00F0FF]/30 bg-gradient-to-r from-[#00F0FF]/5 to-[#7000FF]/5" onClick={() => navigate("/mock-interview-ai")} data-testid="quick-action-ai-mock-interview">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <div className="w-14 h-14 rounded-full bg-gradient-to-r from-[#00F0FF] to-[#7000FF] flex items-center justify-center">
                    <Brain className="w-7 h-7 text-white" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold mb-1">AI Mock Interview</h3>
                    <p className="text-gray-400 text-sm">Discover your Confidence vs Capability Gap with AI-evaluated video interviews</p>
                  </div>
                </div>
                <div className="hidden md:flex items-center space-x-2 text-[#00F0FF]">
                  <Video className="w-5 h-5" />
                  <span className="text-sm font-medium">Start Now</span>
                </div>
              </div>
            </div>

            <div className="glass-card p-6 hover:-translate-y-1 transition-transform cursor-pointer" onClick={() => navigate("/profile")} data-testid="quick-action-upload-resume">
              <div className="w-12 h-12 rounded-full bg-gradient-to-r from-[#00F0FF] to-[#7000FF] flex items-center justify-center mb-4">
                <Upload className="w-6 h-6 text-black" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Upload Resume</h3>
              <p className="text-gray-400 text-sm">Get AI-powered analysis and ATS score</p>
            </div>

            <div className="glass-card p-6 hover:-translate-y-1 transition-transform cursor-pointer" onClick={() => navigate("/companies")} data-testid="quick-action-explore-companies">
              <div className="w-12 h-12 rounded-full bg-gradient-to-r from-[#FF0080] to-[#00F0FF] flex items-center justify-center mb-4">
                <Building2 className="w-6 h-6 text-black" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Explore Companies</h3>
              <p className="text-gray-400 text-sm">Browse and analyze company DNA</p>
            </div>

            <div className="glass-card p-6 hover:-translate-y-1 transition-transform cursor-pointer" onClick={() => navigate("/applications")} data-testid="quick-action-track-applications">
              <div className="w-12 h-12 rounded-full bg-gradient-to-r from-[#7000FF] to-[#FF0080] flex items-center justify-center mb-4">
                <FileText className="w-6 h-6 text-white" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Track Applications</h3>
              <p className="text-gray-400 text-sm">Monitor your application status</p>
            </div>

            <div className="glass-card p-6 hover:-translate-y-1 transition-transform cursor-pointer" onClick={() => navigate("/analytics")} data-testid="quick-action-view-analytics">
              <div className="w-12 h-12 rounded-full bg-gradient-to-r from-[#00F0FF] to-[#FF0080] flex items-center justify-center mb-4">
                <BarChart3 className="w-6 h-6 text-black" />
              </div>
              <h3 className="text-xl font-semibold mb-2">View Analytics</h3>
              <p className="text-gray-400 text-sm">Analyze your progress and skills</p>
            </div>
          </div>
        </div>

        {/* Companies Section */}
        <div className="mb-12">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold font-heading">Top Companies</h2>
            <Link to="/companies">
              <Button variant="ghost" className="text-[#00F0FF] hover:bg-white/10" data-testid="view-all-companies-btn">
                View All
              </Button>
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {companies.map((company) => (
              <div
                key={company.id}
                className="glass-card p-6 hover:-translate-y-1 transition-transform cursor-pointer"
                onClick={() => navigate(`/companies/${company.id}`)}
                data-testid={`company-card-${company.id}`}
              >
                <div className="flex items-center space-x-3 mb-4">
                  <div className="w-12 h-12 rounded-lg bg-white flex items-center justify-center">
                    <img src={company.logo} alt={company.name} className="w-10 h-10 object-contain" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg">{company.name}</h3>
                    <p className="text-sm text-gray-400">{company.roles.join(", ")}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-400">Threshold</span>
                  <span className="text-[#00F0FF] font-semibold">{company.readiness_threshold}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Applications */}
        {applications.length > 0 && (
          <div>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold font-heading">Recent Applications</h2>
              <Link to="/applications">
                <Button variant="ghost" className="text-[#00F0FF] hover:bg-white/10" data-testid="view-all-applications-btn">
                  View All
                </Button>
              </Link>
            </div>
            <div className="space-y-4">
              {applications.map((app) => (
                <div key={app.id} className="glass-card p-6" data-testid={`application-card-${app.id}`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <div className="w-12 h-12 rounded-lg bg-white flex items-center justify-center">
                        <Building2 className="w-6 h-6 text-gray-800" />
                      </div>
                      <div>
                        <h3 className="font-semibold">{app.company?.name || "Company"}</h3>
                        <p className="text-sm text-gray-400">Applied {new Date(app.applied_at).toLocaleDateString()}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span
                        className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${
                          app.status === "shortlisted"
                            ? "bg-green-500/20 text-green-400"
                            : app.status === "under_review"
                            ? "bg-yellow-500/20 text-yellow-400"
                            : "bg-red-500/20 text-red-400"
                        }`}
                      >
                        {app.status.replace("_", " ").toUpperCase()}
                      </span>
                      <p className="text-sm text-gray-400 mt-1">Score: {app.readiness_score}%</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}