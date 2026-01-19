import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Target, LogOut, FileText, Send, BarChart3, Users, TrendingUp, Award, AlertTriangle, CheckCircle2, Eye, ThumbsUp, Lightbulb, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, Legend } from "recharts";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const COLORS = ["#00F0FF", "#FF0080", "#7000FF", "#F59E0B"];

export default function CompanyDashboard({ user }) {
  const [activeTab, setActiveTab] = useState("overview");
  const [dashboard, setDashboard] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [showPreDriveForm, setShowPreDriveForm] = useState(false);
  const [showFeedbackForm, setShowFeedbackForm] = useState(false);
  const [formData, setFormData] = useState({
    role: "",
    team: "",
    must_have_skills: [],
    nice_to_have_skills: [],
    interview_focus: { dsa: 40, coreCS: 20, projects: 20, communication: 10, systemDesign: 10 },
    expected_readiness: 70,
    cgpa_importance: 50,
    positions: 5,
    deadline: ""
  });
  const [feedbackData, setFeedbackData] = useState({
    drive_id: "drive-001",
    satisfaction_score: 3,
    skill_match_accuracy: 70,
    conversion_rate: 30,
    candidate_quality: { technical: 3, communication: 3, problemSolving: 3, culturalFit: 3 },
    gaps_noticed: [],
    expectations_met: "partially",
    suggestions: "",
    platform_feedback: { shortlistRelevance: 3, screeningAccuracy: 3, readinessScoringHelpful: 3, easeOfUse: 4 }
  });
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    if (user.role !== "company") {
      toast.error("Access denied: Company role required");
      navigate("/dashboard");
      return;
    }
    fetchDashboard();
    fetchCandidates();
  }, []);

  const fetchDashboard = async () => {
    const token = localStorage.getItem("token");
    try {
      const response = await fetch(`${API}/companies/dashboard`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setDashboard(data);
      }
    } catch (error) {
      toast.error("Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  };
  
  const fetchCandidates = async () => {
    const token = localStorage.getItem("token");
    try {
      // In real implementation, this would fetch candidates who applied to this company
      // For now, we'll use mock data
      const mockCandidates = [
        {
          id: "1",
          name: "Candidate #A1B2",
          readiness_score: 78,
          skill_match: 85,
          strengths: ["DSA", "System Design", "Python"],
          risks: [],
          why_recommended: "Strong technical foundation with 85% skill match. Demonstrated proficiency in required DSA and System Design areas. Resume shows 2 production-scale projects."
        },
        {
          id: "2",
          name: "Candidate #C3D4",
          readiness_score: 82,
          skill_match: 90,
          strengths: ["Full Stack", "React", "Node.js", "MongoDB"],
          risks: [],
          why_recommended: "Excellent full-stack expertise matching your tech stack. 3 years of project experience with modern frameworks. Communication skills validated by alumni."
        },
        {
          id: "3",
          name: "Candidate #E5F6",
          readiness_score: 65,
          skill_match: 70,
          strengths: ["Java", "Basic DSA"],
          risks: ["Limited system design experience", "No production projects"],
          why_recommended: "Meets minimum threshold but requires training in advanced areas. Good potential with proper mentorship. Strong work ethic noted by professors."
        }
      ];
      setCandidates(mockCandidates);
    } catch (error) {
      console.error("Failed to load candidates");
    }
  };

  const handleSubmitPreDrive = async () => {
    const token = localStorage.getItem("token");
    try {
      const payload = {
        ...formData,
        must_have_skills: formData.must_have_skills.map((s, i) => ({ skill: s, priority: i + 1 })),
        deadline: new Date(formData.deadline).toISOString()
      };

      const response = await fetch(`${API}/companies/pre-drive-form`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        toast.success("Pre-drive form submitted! AI will now screen candidates based on your DNA.");
        setShowPreDriveForm(false);
        fetchDashboard();
      } else {
        toast.error("Failed to submit form");
      }
    } catch (error) {
      toast.error("An error occurred");
    }
  };
  
  const handleSubmitFeedback = async () => {
    const token = localStorage.getItem("token");
    try {
      const response = await fetch(`${API}/companies/post-drive-feedback`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(feedbackData)
      });

      if (response.ok) {
        const data = await response.json();
        toast.success(`Feedback submitted! Your Trust Index updated to ${data.trust_index.toFixed(0)}`);
        setShowFeedbackForm(false);
        fetchDashboard();
      } else {
        toast.error("Failed to submit feedback");
      }
    } catch (error) {
      toast.error("An error occurred");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    window.location.href = "/";
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#030014] flex items-center justify-center">
        <div className="text-2xl text-white">Loading hiring intelligence...</div>
      </div>
    );
  }

  const dnaData = dashboard?.dna_profile ? Object.entries(dashboard.dna_profile).map(([name, value]) => ({ name, value })) : [];
  const conversionRate = dashboard?.metrics?.shortlisted > 0 ? (5 / dashboard.metrics.shortlisted * 100).toFixed(1) : 0; // Mock: 5 offers

  return (
    <div className="min-h-screen bg-[#030014] text-white">
      {/* Professional Navbar */}
      <nav className="border-b border-white/10 bg-black/20 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-2">
              <div className="w-10 h-10 rounded bg-gradient-to-r from-[#00F0FF] to-[#7000FF] flex items-center justify-center">
                <Target className="w-6 h-6 text-white" />
              </div>
              <div>
                <span className="text-xl font-bold font-heading">Selectra Recruiter</span>
                <p className="text-xs text-gray-400">Hiring Intelligence Platform</p>
              </div>
            </div>
            <div className="flex items-center space-x-6">
              <div className="text-right">
                <p className="text-sm font-semibold">{user.company_name || user.name}</p>
                <p className="text-xs text-gray-400">Trust Index: {dashboard?.metrics?.trust_index?.toFixed(0) || 0}/100</p>
              </div>
              <Button onClick={handleLogout} variant="ghost" size="sm" className="text-white hover:bg-white/10">
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Value Proposition */}
        <div className="mb-8 glass-card p-6 border-l-4 border-[#00F0FF]">
          <div className="flex items-start space-x-4">
            <Lightbulb className="w-8 h-8 text-[#00F0FF] flex-shrink-0 mt-1" />
            <div>
              <h2 className="text-xl font-bold mb-2">Data-Backed Hiring Decisions</h2>
              <p className="text-gray-300 text-sm leading-relaxed">
                Get explainable candidate shortlists, hiring insights, and a feedback loop that continuously improves quality. 
                Reduce hiring risk with AI-powered screening and transparent readiness scores.
              </p>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="mb-8 flex space-x-2 overflow-x-auto pb-2">
          <Button
            onClick={() => setActiveTab("overview")}
            className={activeTab === "overview" ? "bg-[#00F0FF] text-black hover:bg-[#00F0FF]/90" : "bg-white/5 hover:bg-white/10"}
          >
            <BarChart3 className="w-4 h-4 mr-2" />
            Overview
          </Button>
          <Button
            onClick={() => setActiveTab("setup")}
            className={activeTab === "setup" ? "bg-[#00F0FF] text-black hover:bg-[#00F0FF]/90" : "bg-white/5 hover:bg-white/10"}
          >
            <Filter className="w-4 h-4 mr-2" />
            DNA Setup
          </Button>
          <Button
            onClick={() => setActiveTab("candidates")}
            className={activeTab === "candidates" ? "bg-[#00F0FF] text-black hover:bg-[#00F0FF]/90" : "bg-white/5 hover:bg-white/10"}
          >
            <Users className="w-4 h-4 mr-2" />
            Candidate Shortlist
          </Button>
          <Button
            onClick={() => setActiveTab("analytics")}
            className={activeTab === "analytics" ? "bg-[#00F0FF] text-black hover:bg-[#00F0FF]/90" : "bg-white/5 hover:bg-white/10"}
          >
            <TrendingUp className="w-4 h-4 mr-2" />
            Expectation vs Reality
          </Button>
          <Button
            onClick={() => setActiveTab("feedback")}
            className={activeTab === "feedback" ? "bg-[#00F0FF] text-black hover:bg-[#00F0FF]/90" : "bg-white/5 hover:bg-white/10"}
          >
            <Send className="w-4 h-4 mr-2" />
            Submit Feedback
          </Button>
          <Button
            onClick={() => setActiveTab("trust")}
            className={activeTab === "trust" ? "bg-[#00F0FF] text-black hover:bg-[#00F0FF]/90" : "bg-white/5 hover:bg-white/10"}
          >
            <Award className="w-4 h-4 mr-2" />
            Trust Index
          </Button>
        </div>

        {/* Overview Tab */}
        {activeTab === "overview" && (
          <div className="space-y-8">
            {/* Hiring Overview KPIs */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
              <div className="glass-card p-6 border-l-4 border-[#00F0FF]">
                <Users className="w-8 h-8 text-[#00F0FF] mb-3" />
                <div className="text-3xl font-bold text-[#00F0FF] mb-1">{dashboard?.metrics?.total_drives || 0}</div>
                <p className="text-gray-400 text-sm">Active Drives</p>
              </div>
              
              <div className="glass-card p-6 border-l-4 border-[#FF0080]">
                <Eye className="w-8 h-8 text-[#FF0080] mb-3" />
                <div className="text-3xl font-bold text-[#FF0080] mb-1">{dashboard?.metrics?.total_applications || 0}</div>
                <p className="text-gray-400 text-sm">Students Evaluated</p>
              </div>
              
              <div className="glass-card p-6 border-l-4 border-[#7000FF]">
                <CheckCircle2 className="w-8 h-8 text-[#7000FF] mb-3" />
                <div className="text-3xl font-bold text-[#7000FF] mb-1">{dashboard?.metrics?.shortlisted || 0}</div>
                <p className="text-gray-400 text-sm">Shortlisted</p>
              </div>
              
              <div className="glass-card p-6 border-l-4 border-[#F59E0B]">
                <TrendingUp className="w-8 h-8 text-[#F59E0B] mb-3" />
                <div className="text-3xl font-bold text-[#F59E0B] mb-1">{conversionRate}%</div>
                <p className="text-gray-400 text-sm">Conversion Rate</p>
                <p className="text-xs text-gray-500 mt-1">Interview → Offer</p>
              </div>
              
              <div className="glass-card p-6 border-l-4 border-[#10B981]">
                <Award className="w-8 h-8 text-[#10B981] mb-3" />
                <div className="text-3xl font-bold text-[#10B981] mb-1">72.5</div>
                <p className="text-gray-400 text-sm">Avg Readiness</p>
                <p className="text-xs text-gray-500 mt-1">of shortlisted</p>
              </div>
            </div>

            {/* Company DNA Profile */}
            {dnaData.length > 0 && (
              <div className="glass-card p-8">
                <h2 className="text-2xl font-bold font-heading mb-6">Your Company DNA Profile</h2>
                <p className="text-gray-400 mb-6">This powers AI screening and candidate matching. Update via DNA Setup tab.</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie data={dnaData} cx="50%" cy="50%" labelLine={false} label outerRadius={100} fill="#8884d8" dataKey="value">
                        {dnaData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="space-y-3">
                    <h3 className="font-semibold mb-4">Hiring Priorities</h3>
                    {dnaData.map((item, index) => (
                      <div key={item.name} className="flex items-center justify-between p-3 bg-white/5 rounded-lg">
                        <div className="flex items-center space-x-3">
                          <div className="w-4 h-4 rounded" style={{ backgroundColor: COLORS[index % COLORS.length] }}></div>
                          <span>{item.name}</span>
                        </div>
                        <span className="font-semibold text-lg">{item.value}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Quick Actions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="glass-card p-8 hover:-translate-y-1 transition-all cursor-pointer border-2 border-[#00F0FF]/30" onClick={() => setActiveTab("setup")}>
                <Filter className="w-10 h-10 text-[#00F0FF] mb-4" />
                <h3 className="text-xl font-bold mb-2">Setup Hiring DNA</h3>
                <p className="text-gray-400 text-sm mb-4">Define what you want before hiring. AI screens candidates based on your criteria.</p>
                <div className="flex items-center text-[#00F0FF] text-sm font-semibold">
                  <span>Configure Now</span>
                  <span className="ml-2">→</span>
                </div>
              </div>
              
              <div className="glass-card p-8 hover:-translate-y-1 transition-all cursor-pointer border-2 border-[#FF0080]/30" onClick={() => setActiveTab("candidates")}>
                <Users className="w-10 h-10 text-[#FF0080] mb-4" />
                <h3 className="text-xl font-bold mb-2">View Shortlisted Candidates</h3>
                <p className="text-gray-400 text-sm mb-4">Explainable AI shortlist with readiness scores, skill match, and recommendations.</p>
                <div className="flex items-center text-[#FF0080] text-sm font-semibold">
                  <span>{candidates.length} Candidates Ready</span>
                  <span className="ml-2">→</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* DNA Setup Tab */}
        {activeTab === "setup" && (
          <div className="glass-card p-8">
            <h2 className="text-2xl font-bold font-heading mb-4">Company DNA Setup (Pre-Hire Configuration)</h2>
            <p className="text-gray-400 mb-8">Define your hiring requirements. This directly powers AI shortlisting and readiness scoring.</p>
            
            <div className="space-y-6 max-h-[600px] overflow-y-auto pr-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label className="text-white">Role Name *</Label>
                  <Input
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    placeholder="Backend Engineer, SDE-2, Full Stack Developer"
                    className="bg-white/5 border-white/10 text-white"
                  />
                </div>
                <div>
                  <Label className="text-white">Team / Department *</Label>
                  <Input
                    value={formData.team}
                    onChange={(e) => setFormData({ ...formData, team: e.target.value })}
                    placeholder="Payments Team, Core Engineering"
                    className="bg-white/5 border-white/10 text-white"
                  />
                </div>
              </div>

              <div>
                <Label className="text-white">Must-Have Skills (comma separated, ranked by priority) *</Label>
                <Input
                  placeholder="Python, DSA, System Design, Kubernetes"
                  onChange={(e) => setFormData({ ...formData, must_have_skills: e.target.value.split(",").map(s => s.trim()) })}
                  className="bg-white/5 border-white/10 text-white"
                />
                <p className="text-xs text-gray-500 mt-1">List in priority order - first = highest priority</p>
              </div>
              
              <div>
                <Label className="text-white">Nice-to-Have Skills (comma separated)</Label>
                <Input
                  placeholder="Go, Docker, AWS, GraphQL"
                  onChange={(e) => setFormData({ ...formData, nice_to_have_skills: e.target.value.split(",").map(s => s.trim()) })}
                  className="bg-white/5 border-white/10 text-white"
                />
              </div>

              <div>
                <Label className="text-white mb-4 block">Interview Focus Areas (Total = 100%)</Label>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                  {Object.entries(formData.interview_focus).map(([key, value]) => (
                    <div key={key}>
                      <Label className="text-sm text-gray-400 capitalize">{key === "dsa" ? "DSA" : key === "coreCS" ? "Core CS" : key.replace(/([A-Z])/g, ' $1')}</Label>
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        value={value}
                        onChange={(e) => setFormData({
                          ...formData,
                          interview_focus: { ...formData.interview_focus, [key]: parseInt(e.target.value) || 0 }
                        })}
                        className="bg-white/5 border-white/10 text-white"
                      />
                    </div>
                  ))}
                </div>
                <p className="text-xs text-gray-500 mt-2">Current total: {Object.values(formData.interview_focus).reduce((a, b) => a + b, 0)}%</p>
              </div>

              <div>
                <Label className="text-white">Minimum Readiness Threshold (%)</Label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={formData.expected_readiness}
                  onChange={(e) => setFormData({ ...formData, expected_readiness: parseInt(e.target.value) })}
                  className="w-full"
                />
                <div className="flex justify-between text-sm mt-2">
                  <span className="text-gray-400">Flexible (0%)</span>
                  <span className="text-2xl font-bold text-[#00F0FF]">{formData.expected_readiness}%</span>
                  <span className="text-gray-400">Strict (100%)</span>
                </div>
              </div>

              <div>
                <Label className="text-white">CGPA Importance</Label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={formData.cgpa_importance}
                  onChange={(e) => setFormData({ ...formData, cgpa_importance: parseInt(e.target.value) })}
                  className="w-full"
                />
                <div className="flex justify-between text-sm mt-2">
                  <span className="text-gray-400">Not Important</span>
                  <span className="font-bold text-white">{formData.cgpa_importance}%</span>
                  <span className="text-gray-400">Very Important</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label className="text-white">Number of Positions *</Label>
                  <Input
                    type="number"
                    min="1"
                    value={formData.positions}
                    onChange={(e) => setFormData({ ...formData, positions: parseInt(e.target.value) })}
                    className="bg-white/5 border-white/10 text-white"
                  />
                </div>
                <div>
                  <Label className="text-white">Application Deadline *</Label>
                  <Input
                    type="date"
                    value={formData.deadline}
                    onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                    className="bg-white/5 border-white/10 text-white"
                  />
                </div>
              </div>
            </div>

            <div className="mt-8 flex space-x-4">
              <Button onClick={handleSubmitPreDrive} size="lg" className="flex-1 bg-gradient-to-r from-[#00F0FF] to-[#7000FF] hover:opacity-90 text-lg py-6">
                <Filter className="mr-2" />
                Save DNA & Start AI Screening
              </Button>
              <Button variant="outline" className="border-white/20" onClick={() => setActiveTab("overview")}>
                Cancel
              </Button>
            </div>
          </div>
        )}

        {/* Candidates Tab - Explainable Shortlist */}
        {activeTab === "candidates" && (
          <div className="space-y-6">
            <div className="glass-card p-6 bg-blue-500/10 border border-blue-500/30">
              <h3 className="font-semibold mb-2 text-blue-400">Explainable AI Shortlisting</h3>
              <p className="text-sm text-gray-300">
                Each candidate comes with transparent readiness scores, skill match percentages, and AI-generated recommendations explaining WHY they were shortlisted.
              </p>
            </div>

            {candidates.map((candidate) => (
              <div key={candidate.id} className="glass-card p-8 border-l-4 border-[#00F0FF]">
                <div className="flex items-start justify-between mb-6">
                  <div>
                    <h3 className="text-2xl font-bold mb-1">{candidate.name}</h3>
                    <p className="text-sm text-gray-400">Anonymized for privacy • Click to reveal after shortlist confirmation</p>
                  </div>
                  <div className="text-right">
                    <div className="text-4xl font-bold gradient-text mb-1">{candidate.readiness_score}%</div>
                    <p className="text-sm text-gray-400">Readiness Score</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                  <div className="p-4 bg-[#00F0FF]/10 rounded-lg border border-[#00F0FF]/30">
                    <div className="text-2xl font-bold text-[#00F0FF] mb-1">{candidate.skill_match}%</div>
                    <p className="text-sm text-gray-400">Skill Match</p>
                  </div>
                  
                  <div className="p-4 bg-green-500/10 rounded-lg border border-green-500/30">
                    <div className="flex items-center space-x-2 mb-2">
                      <CheckCircle2 className="w-5 h-5 text-green-400" />
                      <span className="font-semibold text-green-400">Strengths</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {candidate.strengths.map(s => (
                        <span key={s} className="text-xs px-2 py-1 bg-green-500/20 text-green-300 rounded">{s}</span>
                      ))}
                    </div>
                  </div>
                  
                  <div className="p-4 bg-yellow-500/10 rounded-lg border border-yellow-500/30">
                    <div className="flex items-center space-x-2 mb-2">
                      <AlertTriangle className="w-5 h-5 text-yellow-400" />
                      <span className="font-semibold text-yellow-400">Risk Flags</span>
                    </div>
                    {candidate.risks.length > 0 ? (
                      <div className="text-xs text-yellow-300 space-y-1">
                        {candidate.risks.map((r, i) => <p key={i}>• {r}</p>)}
                      </div>
                    ) : (
                      <p className="text-xs text-gray-400">No major risks identified</p>
                    )}
                  </div>
                </div>

                <div className="p-4 bg-[#7000FF]/10 border border-[#7000FF]/30 rounded-lg">
                  <div className="flex items-start space-x-2 mb-2">
                    <Lightbulb className="w-5 h-5 text-[#7000FF] flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-[#7000FF] mb-2">Why Recommended (AI Explanation)</p>
                      <p className="text-sm text-gray-300 leading-relaxed">{candidate.why_recommended}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex space-x-4">
                  <Button size="sm" className="bg-green-500 hover:bg-green-600">
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    Shortlist for Interview
                  </Button>
                  <Button size="sm" variant="outline" className="border-white/20">
                    View Full Profile
                  </Button>
                  <Button size="sm" variant="outline" className="border-white/20">
                    Request More Info
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Analytics Tab - Expectation vs Reality */}
        {activeTab === "analytics" && (
          <div className="space-y-8">
            <div className="glass-card p-8">
              <h2 className="text-2xl font-bold font-heading mb-6">Expectation vs Reality Analytics</h2>
              <p className="text-gray-400 mb-8">Post-hire insights showing expected vs observed skills to improve future hiring</p>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                <div>
                  <h3 className="font-semibold mb-4">Expected Skills (From DNA Setup)</h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={[
                      { skill: "DSA", expected: 90, observed: 70 },
                      { skill: "System Design", expected: 80, observed: 85 },
                      { skill: "Projects", expected: 70, observed: 75 },
                      { skill: "Communication", expected: 60, observed: 80 }
                    ]}>
                      <XAxis dataKey="skill" stroke="#fff" />
                      <YAxis stroke="#fff" />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="expected" fill="#00F0FF" name="Expected" />
                      <Bar dataKey="observed" fill="#FF0080" name="Observed" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                
                <div className="space-y-4">
                  <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
                    <h4 className="font-semibold text-red-400 mb-2">Common Gaps Noticed</h4>
                    <ul className="text-sm text-gray-300 space-y-1">
                      <li>• DSA: 20% below expected (Need more LeetCode practice)</li>
                      <li>• Production experience: Limited real-world exposure</li>
                      <li>• System design: Theoretical knowledge only</li>
                    </ul>
                  </div>
                  
                  <div className="p-4 bg-green-500/10 border border-green-500/30 rounded-lg">
                    <h4 className="font-semibold text-green-400 mb-2">Positive Surprises</h4>
                    <ul className="text-sm text-gray-300 space-y-1">
                      <li>• Communication: 20% above expected</li>
                      <li>• Learning agility: Faster than anticipated</li>
                      <li>• Team collaboration: Excellent cultural fit</li>
                    </ul>
                  </div>
                  
                  <div className="p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                    <h4 className="font-semibold text-blue-400 mb-2">Recommendations for Next Cycle</h4>
                    <ul className="text-sm text-gray-300 space-y-1">
                      <li>• Increase DSA threshold from 70% to 80%</li>
                      <li>• Add "production projects" as must-have skill</li>
                      <li>• Reduce CGPA importance (doesn't correlate with performance)</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            {/* Talent Pipeline Preview */}
            <div className="glass-card p-8">
              <h2 className="text-2xl font-bold font-heading mb-6">Talent Pipeline Preview (Future Candidates)</h2>
              <p className="text-gray-400 mb-6">Students approaching your readiness threshold - potential for next hiring cycle</p>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="p-6 bg-white/5 rounded-lg border border-white/10">
                  <div className="text-3xl font-bold text-[#F59E0B] mb-2">12</div>
                  <p className="text-sm text-gray-400 mb-3">Students at 60-70% readiness</p>
                  <p className="text-xs text-gray-500">Estimated ready in: 2-3 months</p>
                </div>
                
                <div className="p-6 bg-white/5 rounded-lg border border-white/10">
                  <div className="text-3xl font-bold text-[#00F0FF] mb-2">DSA, Projects</div>
                  <p className="text-sm text-gray-400 mb-3">Fastest improving skills</p>
                  <p className="text-xs text-gray-500">+15% avg growth this month</p>
                </div>
                
                <div className="p-6 bg-white/5 rounded-lg border border-white/10">
                  <div className="text-3xl font-bold text-[#FF0080] mb-2">8</div>
                  <p className="text-sm text-gray-400 mb-3">Newly uploaded resumes</p>
                  <p className="text-xs text-gray-500">Awaiting AI screening</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Feedback Tab */}
        {activeTab === "feedback" && (
          <div className="glass-card p-8">
            <h2 className="text-2xl font-bold font-heading mb-4">Submit Post-Drive Feedback</h2>
            <p className="text-gray-400 mb-8">Your feedback improves Company DNA, refines AI screening, and increases your Trust Index</p>
            
            <div className="space-y-6 max-h-[600px] overflow-y-auto pr-4">
              <div>
                <Label className="text-white mb-3 block">Overall Satisfaction (1-5 stars)</Label>
                <div className="flex space-x-2">
                  {[1,2,3,4,5].map(star => (
                    <button
                      key={star}
                      onClick={() => setFeedbackData({ ...feedbackData, satisfaction_score: star })}
                      className={`text-4xl ${star <= feedbackData.satisfaction_score ? 'text-yellow-400' : 'text-gray-600'}`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <Label className="text-white">Skill Match Accuracy (%)</Label>
                <p className="text-xs text-gray-500 mb-2">How well did shortlisted candidates match your requirements?</p>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={feedbackData.skill_match_accuracy}
                  onChange={(e) => setFeedbackData({ ...feedbackData, skill_match_accuracy: parseInt(e.target.value) })}
                  className="w-full"
                />
                <div className="text-center text-2xl font-bold text-[#00F0FF] mt-2">{feedbackData.skill_match_accuracy}%</div>
              </div>

              <div>
                <Label className="text-white">Interview → Offer Conversion Rate (%)</Label>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  value={feedbackData.conversion_rate}
                  onChange={(e) => setFeedbackData({ ...feedbackData, conversion_rate: parseInt(e.target.value) })}
                  className="bg-white/5 border-white/10 text-white"
                />
              </div>

              <div>
                <Label className="text-white mb-3 block">Candidate Quality Assessment (1-5 scale)</Label>
                <div className="grid grid-cols-2 gap-4">
                  {Object.keys(feedbackData.candidate_quality).map(key => (
                    <div key={key}>
                      <Label className="text-sm text-gray-400 capitalize mb-2">{key.replace(/([A-Z])/g, ' $1')}</Label>
                      <select
                        value={feedbackData.candidate_quality[key]}
                        onChange={(e) => setFeedbackData({
                          ...feedbackData,
                          candidate_quality: { ...feedbackData.candidate_quality, [key]: parseInt(e.target.value) }
                        })}
                        className="w-full p-2 rounded bg-white/5 border border-white/10 text-white"
                      >
                        {[1,2,3,4,5].map(n => <option key={n} value={n}>{n} - {n===5?'Excellent':n===4?'Good':n===3?'Average':n===2?'Below Avg':'Poor'}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <Label className="text-white">Gaps Noticed Across Candidates (comma separated)</Label>
                <Input
                  placeholder="Weak DSA fundamentals, Poor system design, Lack of production experience"
                  onChange={(e) => setFeedbackData({ ...feedbackData, gaps_noticed: e.target.value.split(",").map(s => s.trim()) })}
                  className="bg-white/5 border-white/10 text-white"
                />
              </div>

              <div>
                <Label className="text-white">Were Expectations Met?</Label>
                <select
                  value={feedbackData.expectations_met}
                  onChange={(e) => setFeedbackData({ ...feedbackData, expectations_met: e.target.value })}
                  className="w-full p-3 rounded bg-white/5 border border-white/10 text-white"
                >
                  <option value="yes">Yes - Exceeded expectations</option>
                  <option value="partially">Partially - Some gaps but acceptable</option>
                  <option value="no">No - Significantly below expectations</option>
                </select>
              </div>

              <div>
                <Label className="text-white">Suggestions for Improvement</Label>
                <Textarea
                  value={feedbackData.suggestions}
                  onChange={(e) => setFeedbackData({ ...feedbackData, suggestions: e.target.value })}
                  placeholder="Share suggestions for improving candidate quality, screening accuracy, or platform features..."
                  rows={4}
                  className="bg-white/5 border-white/10 text-white"
                />
              </div>

              <div>
                <Label className="text-white mb-3 block">Platform Feedback (1-5 scale)</Label>
                <div className="grid grid-cols-2 gap-4">
                  {Object.keys(feedbackData.platform_feedback).map(key => (
                    <div key={key}>
                      <Label className="text-sm text-gray-400 capitalize mb-2">{key.replace(/([A-Z])/g, ' $1')}</Label>
                      <select
                        value={feedbackData.platform_feedback[key]}
                        onChange={(e) => setFeedbackData({
                          ...feedbackData,
                          platform_feedback: { ...feedbackData.platform_feedback, [key]: parseInt(e.target.value) }
                        })}
                        className="w-full p-2 rounded bg-white/5 border border-white/10 text-white"
                      >
                        {[1,2,3,4,5].map(n => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-8 flex space-x-4">
              <Button onClick={handleSubmitFeedback} size="lg" className="flex-1 bg-gradient-to-r from-[#FF0080] to-[#7000FF] hover:opacity-90 text-lg py-6">
                <Send className="mr-2" />
                Submit Feedback & Update Trust Index
              </Button>
              <Button variant="outline" className="border-white/20" onClick={() => setActiveTab("overview")}>
                Cancel
              </Button>
            </div>
          </div>
        )}

        {/* Trust Index Tab */}
        {activeTab === "trust" && (
          <div className="space-y-8">
            <div className="glass-card p-8 bg-gradient-to-r from-[#F59E0B]/20 to-[#FF0080]/20 border-2 border-[#F59E0B]/50">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-3xl font-bold mb-2">Your Company Trust Index</h2>
                  <p className="text-gray-300">Private view - only visible to you and TPOs</p>
                </div>
                <div className="text-center">
                  <div className="text-6xl font-bold gradient-text mb-2">{dashboard?.metrics?.trust_index?.toFixed(0) || 0}</div>
                  <p className="text-sm text-gray-400">/ 100</p>
                </div>
              </div>
            </div>

            <div className="glass-card p-8">
              <h3 className="text-xl font-bold mb-6">Trust Score Breakdown</h3>
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-gray-400">Satisfaction Score (40% weight)</span>
                    <span className="font-semibold">85/100</span>
                  </div>
                  <div className="w-full bg-white/10 rounded-full h-3">
                    <div className="bg-gradient-to-r from-[#00F0FF] to-[#7000FF] h-3 rounded-full" style={{ width: "85%" }} />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-gray-400">Conversion Ratio (30% weight)</span>
                    <span className="font-semibold">70/100</span>
                  </div>
                  <div className="w-full bg-white/10 rounded-full h-3">
                    <div className="bg-gradient-to-r from-[#FF0080] to-[#7000FF] h-3 rounded-full" style={{ width: "70%" }} />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-gray-400">Feedback Transparency (15% weight)</span>
                    <span className="font-semibold">90/100</span>
                  </div>
                  <div className="w-full bg-white/10 rounded-full h-3">
                    <div className="bg-gradient-to-r from-[#F59E0B] to-[#FF0080] h-3 rounded-full" style={{ width: "90%" }} />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-gray-400">Historical Consistency (15% weight)</span>
                    <span className="font-semibold">80/100</span>
                  </div>
                  <div className="w-full bg-white/10 rounded-full h-3">
                    <div className="bg-gradient-to-r from-[#7000FF] to-[#00F0FF] h-3 rounded-full" style={{ width: "80%" }} />
                  </div>
                </div>
              </div>
            </div>

            <div className="glass-card p-8">
              <h3 className="text-xl font-bold mb-6">How to Improve Your Trust Index</h3>
              <div className="space-y-4">
                <div className="flex items-start space-x-3 p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                  <ThumbsUp className="w-5 h-5 text-blue-400 flex-shrink-0 mt-1" />
                  <div>
                    <p className="font-semibold text-blue-400 mb-1">Submit detailed post-drive feedback</p>
                    <p className="text-sm text-gray-300">Complete feedback forms with specific skill gaps and suggestions. This increases transparency score by 10-15 points.</p>
                  </div>
                </div>

                <div className="flex items-start space-x-3 p-4 bg-green-500/10 border border-green-500/30 rounded-lg">
                  <CheckCircle2 className="w-5 h-5 text-green-400 flex-shrink-0 mt-1" />
                  <div>
                    <p className="font-semibold text-green-400 mb-1">Maintain consistent hiring standards</p>
                    <p className="text-sm text-gray-300">Stick to your stated DNA requirements. Inconsistent screening signals unreliable feedback loop.</p>
                  </div>
                </div>

                <div className="flex items-start space-x-3 p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
                  <TrendingUp className="w-5 h-5 text-yellow-400 flex-shrink-0 mt-1" />
                  <div>
                    <p className="font-semibold text-yellow-400 mb-1">Improve interview → offer conversion</p>
                    <p className="text-sm text-gray-300">Higher conversion (>30%) shows accurate shortlisting. Refine your DNA setup if conversion is low.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
