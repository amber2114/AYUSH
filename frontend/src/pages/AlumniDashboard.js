import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Target, LogOut, MessageSquare, Award, TrendingUp, Users, FileCheck, Briefcase, AlertCircle, CheckCircle2, Star, TrendingDown, Building2, Zap, Eye, ThumbsUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function AlumniDashboard({ user }) {
  const [dashboard, setDashboard] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [reviewQueue, setReviewQueue] = useState([]);
  
  // Modals
  const [showInsightForm, setShowInsightForm] = useState(false);
  const [showTrendForm, setShowTrendForm] = useState(false);
  const [showProfileValidation, setShowProfileValidation] = useState(false);
  
  // Form Data
  const [insightData, setInsightData] = useState({
    company: "",
    role: "",
    actual_skills_used: [],
    interview_difficulty: 5,
    resume_misses: "",
    common_mistakes: [],
    tips: "",
    recommend: true
  });
  
  const [trendData, setTrendData] = useState({
    trending_skills: [],
    tech_stack_shifts: [],
    new_tools: [],
    role_evolution: "",
    obsolete_skills: [],
    critical_skills: []
  });
  
  const [validationData, setValidationData] = useState({
    student_id: "",
    readiness_score: 70,
    resume_quality: 3,
    project_relevance: 3,
    skill_credibility: 3,
    feedback: "",
    improvements: []
  });
  
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    if (user.role !== "alumni") {
      toast.error("Access denied: Alumni role required");
      navigate("/dashboard");
      return;
    }
    fetchDashboard();
    fetchReviewQueue();
  }, []);

  const fetchDashboard = async () => {
    const token = localStorage.getItem("token");
    try {
      const response = await fetch(`${API}/alumni/dashboard`, {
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
  
  const fetchReviewQueue = async () => {
    const token = localStorage.getItem("token");
    try {
      const response = await fetch(`${API}/alumni/review-queue`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setReviewQueue(data.students || []);
      }
    } catch (error) {
      console.error("Failed to load review queue");
    }
  };

  const handleSubmitInsight = async () => {
    const token = localStorage.getItem("token");
    try {
      const response = await fetch(`${API}/alumni/company-insights`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(insightData)
      });

      if (response.ok) {
        toast.success("Industry insight submitted! Company DNA updated. +10 impact points");
        setShowInsightForm(false);
        fetchDashboard();
        // Reset form
        setInsightData({
          company: "",
          role: "",
          actual_skills_used: [],
          interview_difficulty: 5,
          resume_misses: "",
          common_mistakes: [],
          tips: "",
          recommend: true
        });
      } else {
        toast.error("Failed to submit insight");
      }
    } catch (error) {
      toast.error("An error occurred");
    }
  };
  
  const handleSubmitTrend = async () => {
    const token = localStorage.getItem("token");
    try {
      const response = await fetch(`${API}/alumni/industry-trends`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(trendData)
      });

      if (response.ok) {
        toast.success("Trend alert submitted! TPO notified. +15 impact points");
        setShowTrendForm(false);
        fetchDashboard();
        setTrendData({
          trending_skills: [],
          tech_stack_shifts: [],
          new_tools: [],
          role_evolution: "",
          obsolete_skills: [],
          critical_skills: []
        });
      } else {
        toast.error("Failed to submit trend");
      }
    } catch (error) {
      toast.error("An error occurred");
    }
  };
  
  const handleValidateProfile = async (studentId) => {
    const token = localStorage.getItem("token");
    try {
      const payload = { ...validationData, student_id: studentId };
      const response = await fetch(`${API}/alumni/validate-profile/${studentId}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        toast.success("Profile validated! Student readiness updated. +5 impact points");
        setShowProfileValidation(false);
        fetchReviewQueue();
        fetchDashboard();
      } else {
        toast.error("Failed to validate profile");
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
        <div className="text-2xl text-white">Loading your impact dashboard...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#030014] text-white">
      {/* Navbar */}
      <nav className="border-b border-white/10 bg-black/20 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-2">
              <div className="w-10 h-10 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#FF0080] flex items-center justify-center">
                <Award className="w-6 h-6 text-white" />
              </div>
              <div>
                <span className="text-xl font-bold font-heading">Selectra Alumni</span>
                <p className="text-xs text-gray-400">Industry Intelligence Platform</p>
              </div>
            </div>
            <div className="flex items-center space-x-6">
              <div className="text-right">
                <p className="text-sm font-semibold">{user.name}</p>
                <p className="text-xs text-gray-400">{user.current_company || "Company"} • Class of {user.graduation_year || "2020"}</p>
              </div>
              <Button onClick={handleLogout} variant="ghost" size="sm" className="text-white hover:bg-white/10">
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Mission Statement */}
        <div className="mb-8 glass-card p-6 border-l-4 border-[#F59E0B]">
          <div className="flex items-start space-x-4">
            <Zap className="w-8 h-8 text-[#F59E0B] flex-shrink-0 mt-1" />
            <div>
              <h2 className="text-xl font-bold mb-2">Your Industry Experience Shapes Tomorrow's Placements</h2>
              <p className="text-gray-300 text-sm leading-relaxed">
                Every insight you share improves Company DNA accuracy, validates student readiness, and makes hiring fairer. 
                You are a trusted signal provider in the placement intelligence ecosystem.
              </p>
            </div>
          </div>
        </div>

        {/* Impact Score Hero */}
        <div className="mb-8 glass-card p-8 bg-gradient-to-r from-[#F59E0B]/20 to-[#FF0080]/20 border-2 border-[#F59E0B]/30">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-gradient-to-r from-[#F59E0B] to-[#FF0080] mb-4 shadow-[0_0_30px_rgba(245,158,11,0.3)]">
                <span className="text-4xl font-bold">{dashboard?.impact_score || 0}</span>
              </div>
              <h3 className="text-2xl font-bold mb-1">Impact Score</h3>
              <p className="text-sm text-gray-400">Your credibility & influence</p>
            </div>
            
            <div className="border-l border-r border-white/10 px-8">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-400">Students Helped</span>
                  <span className="text-2xl font-bold text-[#00F0FF]">{dashboard?.contributions?.total || 0}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-400">Insights Shared</span>
                  <span className="text-2xl font-bold text-[#FF0080]">{dashboard?.contributions?.insights || 0}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-400">Profiles Validated</span>
                  <span className="text-2xl font-bold text-[#7000FF]">{dashboard?.contributions?.validations || 0}</span>
                </div>
              </div>
            </div>
            
            <div className="text-center">
              <Star className="w-12 h-12 text-[#F59E0B] mx-auto mb-3" />
              <h3 className="text-lg font-semibold mb-2">Recognition Level</h3>
              <div className="text-xl font-bold gradient-text">
                {dashboard?.impact_score >= 100 ? "Elite Contributor" : 
                 dashboard?.impact_score >= 50 ? "Trusted Advisor" : 
                 "Rising Mentor"}
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="mb-8 flex space-x-2 overflow-x-auto pb-2">
          <Button
            onClick={() => setActiveTab("overview")}
            className={activeTab === "overview" ? "bg-[#F59E0B] hover:bg-[#F59E0B]/90" : "bg-white/5 hover:bg-white/10"}
          >
            <Eye className="w-4 h-4 mr-2" />
            Overview
          </Button>
          <Button
            onClick={() => setActiveTab("contribute")}
            className={activeTab === "contribute" ? "bg-[#F59E0B] hover:bg-[#F59E0B]/90" : "bg-white/5 hover:bg-white/10"}
          >
            <MessageSquare className="w-4 h-4 mr-2" />
            Share Insights
          </Button>
          <Button
            onClick={() => setActiveTab("validate")}
            className={activeTab === "validate" ? "bg-[#F59E0B] hover:bg-[#F59E0B]/90" : "bg-white/5 hover:bg-white/10"}
          >
            <FileCheck className="w-4 h-4 mr-2" />
            Validate Skills
          </Button>
          <Button
            onClick={() => setActiveTab("trends")}
            className={activeTab === "trends" ? "bg-[#F59E0B] hover:bg-[#F59E0B]/90" : "bg-white/5 hover:bg-white/10"}
          >
            <TrendingUp className="w-4 h-4 mr-2" />
            Report Trends
          </Button>
          <Button
            onClick={() => setActiveTab("leaderboard")}
            className={activeTab === "leaderboard" ? "bg-[#F59E0B] hover:bg-[#F59E0B]/90" : "bg-white/5 hover:bg-white/10"}
          >
            <Award className="w-4 h-4 mr-2" />
            Top Contributors
          </Button>
        </div>

        {/* Overview Tab */}
        {activeTab === "overview" && (
          <div className="space-y-8">
            {/* Quick Actions */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="glass-card p-6 hover:-translate-y-1 transition-all cursor-pointer border-l-4 border-[#00F0FF]" onClick={() => setActiveTab("contribute")}>
                <Building2 className="w-10 h-10 text-[#00F0FF] mb-4" />
                <h3 className="text-lg font-bold mb-2">Share Company Reality</h3>
                <p className="text-sm text-gray-400 mb-4">What skills matter in practice? What do resumes miss?</p>
                <div className="flex items-center text-[#00F0FF] text-sm font-semibold">
                  <span>Contribute Now</span>
                  <span className="ml-2">\u2192</span>
                </div>
              </div>

              <div className="glass-card p-6 hover:-translate-y-1 transition-all cursor-pointer border-l-4 border-[#FF0080]" onClick={() => setActiveTab("validate")}>
                <FileCheck className="w-10 h-10 text-[#FF0080] mb-4" />
                <h3 className="text-lg font-bold mb-2">Validate Student Profiles</h3>
                <p className="text-sm text-gray-400 mb-4">Review anonymized resumes and rate skill authenticity</p>
                <div className="flex items-center text-[#FF0080] text-sm font-semibold">
                  <span>{reviewQueue.length} Pending</span>
                  <span className="ml-2">\u2192</span>
                </div>
              </div>

              <div className="glass-card p-6 hover:-translate-y-1 transition-all cursor-pointer border-l-4 border-[#7000FF]" onClick={() => setActiveTab("trends")}>
                <TrendingUp className="w-10 h-10 text-[#7000FF] mb-4" />
                <h3 className="text-lg font-bold mb-2">Flag Trend Shifts</h3>
                <p className="text-sm text-gray-400 mb-4">Alert colleges about emerging tools, declining skills</p>
                <div className="flex items-center text-[#7000FF] text-sm font-semibold">
                  <span>Report Trends</span>
                  <span className="ml-2">\u2192</span>
                </div>
              </div>
            </div>

            {/* Recent Impact */}
            <div className="glass-card p-8">
              <h2 className="text-2xl font-bold font-heading mb-6">Your Recent Impact</h2>
              <div className="space-y-4">
                <div className="flex items-start space-x-4 p-4 bg-white/5 rounded-lg">
                  <div className="w-10 h-10 rounded-full bg-green-500/20 flex items-center justify-center flex-shrink-0">
                    <CheckCircle2 className="w-5 h-5 text-green-400" />
                  </div>
                  <div>
                    <p className="font-semibold mb-1">Company DNA Updated</p>
                    <p className="text-sm text-gray-400">Your Google insight improved hiring accuracy by 12%</p>
                    <p className="text-xs text-gray-500 mt-1">2 hours ago • +10 points</p>
                  </div>
                </div>
                <div className="flex items-start space-x-4 p-4 bg-white/5 rounded-lg">
                  <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                    <ThumbsUp className="w-5 h-5 text-blue-400" />
                  </div>
                  <div>
                    <p className="font-semibold mb-1">3 Students Benefited</p>
                    <p className="text-sm text-gray-400">Your skill validation helped students target better roles</p>
                    <p className="text-xs text-gray-500 mt-1">Yesterday • +15 points</p>
                  </div>
                </div>
                <div className="flex items-start space-x-4 p-4 bg-white/5 rounded-lg">
                  <div className="w-10 h-10 rounded-full bg-purple-500/20 flex items-center justify-center flex-shrink-0">
                    <AlertCircle className="w-5 h-5 text-purple-400" />
                  </div>
                  <div>
                    <p className="font-semibold mb-1">Trend Alert Acted Upon</p>
                    <p className="text-sm text-gray-400">TPO scheduled Kubernetes workshop based on your input</p>
                    <p className="text-xs text-gray-500 mt-1">3 days ago • +20 points</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Contribute Tab */}
        {activeTab === "contribute" && (
          <div className="space-y-6">
            <div className="glass-card p-8">
              <h2 className="text-2xl font-bold font-heading mb-4">Share Company Reality & Hiring Intelligence</h2>
              <p className="text-gray-400 mb-8">Your insights directly update Company DNA and help students prepare realistically. Alumni-verified data carries 3x weight.</p>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                <div className="p-6 bg-[#00F0FF]/10 border border-[#00F0FF]/30 rounded-lg">
                  <h3 className="font-semibold mb-3 text-[#00F0FF]">What This Improves</h3>
                  <ul className="space-y-2 text-sm text-gray-300">
                    <li>\u2022 Company DNA accuracy (skills that ACTUALLY matter)</li>
                    <li>\u2022 Student preparation focus areas</li>
                    <li>\u2022 Resume reality check (what's missing vs fluff)</li>
                    <li>\u2022 Interview expectation alignment</li>
                  </ul>
                </div>
                <div className="p-6 bg-[#FF0080]/10 border border-[#FF0080]/30 rounded-lg">
                  <h3 className="font-semibold mb-3 text-[#FF0080]">Your Credibility</h3>
                  <p className="text-sm text-gray-300 mb-2">As an industry professional, your input is tagged:</p>
                  <div className="inline-block px-3 py-1 rounded-full bg-[#F59E0B]/20 text-[#F59E0B] text-xs font-semibold">
                    \u2713 Alumni-Verified Intelligence
                  </div>
                </div>
              </div>

              <Button
                onClick={() => setShowInsightForm(true)}
                size="lg"
                className="w-full bg-gradient-to-r from-[#F59E0B] to-[#FF0080] hover:opacity-90 text-lg py-6"
              >
                <MessageSquare className="mr-2 w-5 h-5" />
                Contribute Company Insight (+10 pts)
              </Button>
            </div>
          </div>
        )}

        {/* Validate Tab */}
        {activeTab === "validate" && (
          <div className="space-y-6">
            <div className="glass-card p-8">
              <h2 className="text-2xl font-bold font-heading mb-4">Skill Validation & Resume Reality Check</h2>
              <p className="text-gray-400 mb-8">Review anonymized student profiles and validate skill authenticity. Your ratings influence readiness scoring and help catch resume inflation.</p>
              
              {reviewQueue.length === 0 ? (
                <div className="text-center py-12">
                  <FileCheck className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-400">No profiles in queue right now. Check back later!</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {reviewQueue.slice(0, 3).map((student) => (
                    <div key={student.id} className="glass-card p-6 border-l-4 border-[#00F0FF]">
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <h3 className="text-lg font-semibold mb-1">Anonymized Profile #{student.id.slice(0, 8)}</h3>
                          <p className="text-sm text-gray-400">Target: {student.applications?.[0]?.company || "Multiple companies"}</p>
                        </div>
                        <span className="px-3 py-1 rounded-full bg-yellow-500/20 text-yellow-400 text-xs">Pending Review</span>
                      </div>
                      
                      <div className="mb-4">
                        <p className="text-sm font-semibold text-gray-400 mb-2">Claimed Skills</p>
                        <div className="flex flex-wrap gap-2">
                          {student.skills?.slice(0, 8).map((skill) => (
                            <span key={skill} className="px-3 py-1 rounded-full bg-white/10 text-sm">{skill}</span>
                          ))}
                        </div>
                      </div>
                      
                      <Button
                        onClick={() => {
                          setValidationData({ ...validationData, student_id: student.id });
                          setShowProfileValidation(true);
                        }}
                        size="sm"
                        className="bg-[#00F0FF] hover:bg-[#00F0FF]/90 text-black"
                      >
                        Validate Profile (+5 pts)
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Trends Tab */}
        {activeTab === "trends" && (
          <div className="space-y-6">
            <div className="glass-card p-8">
              <h2 className="text-2xl font-bold font-heading mb-4">Report Hiring Trends & Tech Shifts</h2>
              <p className="text-gray-400 mb-8">Flag emerging skills, declining tools, and role evolution. Your trend reports power college training decisions and Company DNA drift detection.</p>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                <div className="p-4 bg-green-500/10 border border-green-500/30 rounded-lg text-center">
                  <TrendingUp className="w-8 h-8 text-green-400 mx-auto mb-2" />
                  <p className="text-sm font-semibold">Emerging Skills</p>
                  <p className="text-xs text-gray-400 mt-1">What's hot in industry</p>
                </div>
                <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-lg text-center">
                  <TrendingDown className="w-8 h-8 text-red-400 mx-auto mb-2" />
                  <p className="text-sm font-semibold">Declining Skills</p>
                  <p className="text-xs text-gray-400 mt-1">What's becoming irrelevant</p>
                </div>
                <div className="p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg text-center">
                  <Briefcase className="w-8 h-8 text-blue-400 mx-auto mb-2" />
                  <p className="text-sm font-semibold">Role Evolution</p>
                  <p className="text-xs text-gray-400 mt-1">How jobs are changing</p>
                </div>
              </div>

              <Button
                onClick={() => setShowTrendForm(true)}
                size="lg"
                className="w-full bg-gradient-to-r from-[#7000FF] to-[#00F0FF] hover:opacity-90 text-lg py-6"
              >
                <TrendingUp className="mr-2 w-5 h-5" />
                Submit Trend Alert (+15 pts)
              </Button>
            </div>
          </div>
        )}

        {/* Leaderboard Tab */}
        {activeTab === "leaderboard" && (
          <div className="glass-card p-8">
            <h2 className="text-2xl font-bold font-heading mb-6">Top Alumni Contributors</h2>
            <p className="text-gray-400 mb-8">Recognizing industry professionals who shape placement quality</p>
            
            <div className="space-y-4">
              {dashboard?.leaderboard?.map((alumni, index) => (
                <div key={index} className={`flex items-center justify-between p-6 rounded-lg ${
                  index === 0 ? "bg-gradient-to-r from-[#F59E0B]/20 to-[#FF0080]/20 border-2 border-[#F59E0B]/50" :
                  index === 1 ? "bg-white/10" :
                  index === 2 ? "bg-white/5" : "bg-white/5"
                }`}>
                  <div className="flex items-center space-x-4">
                    <div className={`text-3xl font-bold ${
                      index === 0 ? "text-[#F59E0B]" :
                      index === 1 ? "text-gray-300" :
                      index === 2 ? "text-[#CD7F32]" : "text-gray-400"
                    }`}>
                      #{index + 1}
                    </div>
                    <div>
                      <div className="font-semibold text-lg">{alumni.name}</div>
                      <div className="text-sm text-gray-400">Impact Score: {alumni.readiness_score || 0}</div>
                    </div>
                  </div>
                  {index < 3 && (
                    <Award className={`w-10 h-10 ${
                      index === 0 ? 'text-[#F59E0B]' :
                      index === 1 ? 'text-gray-300' :
                      'text-[#CD7F32]'
                    }`} />
                  )}
                </div>
              )) || <p className="text-gray-400 text-center py-8">Loading contributors...</p>}
            </div>
          </div>
        )}

        {/* Company Insight Form Modal */}
        {showInsightForm && (
          <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 p-4 overflow-y-auto">
            <div className="glass-card p-8 max-w-3xl w-full my-8">
              <h2 className="text-3xl font-bold mb-2">Share Company Reality & Hiring Intelligence</h2>
              <p className="text-gray-400 mb-6">Your input updates Company DNA and helps students prepare realistically</p>
              
              <div className="space-y-6 max-h-[60vh] overflow-y-auto pr-2">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-white">Company Name *</Label>
                    <Input
                      value={insightData.company}
                      onChange={(e) => setInsightData({ ...insightData, company: e.target.value })}
                      placeholder="Google, Amazon, Microsoft..."
                      className="bg-white/5 border-white/10 text-white"
                    />
                  </div>
                  <div>
                    <Label className="text-white">Your Role *</Label>
                    <Input
                      value={insightData.role}
                      onChange={(e) => setInsightData({ ...insightData, role: e.target.value })}
                      placeholder="Software Engineer, SDE-2..."
                      className="bg-white/5 border-white/10 text-white"
                    />
                  </div>
                </div>

                <div>
                  <Label className="text-white">Skills Actually Used Daily (comma separated) *</Label>
                  <Input
                    placeholder="Python, Kubernetes, AWS, System Design, PostgreSQL"
                    onChange={(e) => setInsightData({ ...insightData, actual_skills_used: e.target.value.split(",").map(s => s.trim()) })}
                    className="bg-white/5 border-white/10 text-white"
                  />
                  <p className="text-xs text-gray-500 mt-1">Be honest - what do you REALLY use vs what's in the JD?</p>
                </div>

                <div>
                  <Label className="text-white">What Resumes Usually Miss *</Label>
                  <Textarea
                    value={insightData.resume_misses}
                    onChange={(e) => setInsightData({ ...insightData, resume_misses: e.target.value })}
                    placeholder="Students often miss mentioning experience with CI/CD pipelines, production debugging, or cross-team collaboration..."
                    rows={3}
                    className="bg-white/5 border-white/10 text-white"
                  />
                </div>

                <div>
                  <Label className="text-white">Common Interview Mistakes (comma separated)</Label>
                  <Input
                    placeholder="Over-emphasis on theory, Weak system design thinking, Poor communication of tradeoffs"
                    onChange={(e) => setInsightData({ ...insightData, common_mistakes: e.target.value.split(",").map(s => s.trim()) })}
                    className="bg-white/5 border-white/10 text-white"
                  />
                </div>

                <div>
                  <Label className="text-white">Interview Difficulty (1 = Easy, 10 = Very Hard)</Label>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={insightData.interview_difficulty}
                    onChange={(e) => setInsightData({ ...insightData, interview_difficulty: parseFloat(e.target.value) })}
                    className="w-full"
                  />
                  <div className="flex justify-between text-xs text-gray-400 mt-1">
                    <span>Easy</span>
                    <span className="font-semibold text-white">{insightData.interview_difficulty}/10</span>
                    <span>Very Hard</span>
                  </div>
                </div>

                <div>
                  <Label className="text-white">Practical Tips for Students Targeting This Company *</Label>
                  <Textarea
                    value={insightData.tips}
                    onChange={(e) => setInsightData({ ...insightData, tips: e.target.value })}
                    placeholder="Focus on production-scale projects. Learn distributed systems fundamentals. Practice explaining tradeoffs clearly..."
                    rows={4}
                    className="bg-white/5 border-white/10 text-white"
                  />
                </div>

                <div className="flex items-center space-x-2 p-4 bg-white/5 rounded-lg">
                  <input
                    type="checkbox"
                    checked={insightData.recommend}
                    onChange={(e) => setInsightData({ ...insightData, recommend: e.target.checked })}
                    className="w-5 h-5"
                  />
                  <Label className="text-white cursor-pointer">I would recommend this company to current students</Label>
                </div>
              </div>

              <div className="flex space-x-4 mt-8">
                <Button onClick={handleSubmitInsight} className="flex-1 bg-gradient-to-r from-[#F59E0B] to-[#FF0080] hover:opacity-90 text-lg py-6">
                  Submit Insight (+10 pts)
                </Button>
                <Button onClick={() => setShowInsightForm(false)} variant="outline" className="flex-1 border-white/20 py-6">
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Profile Validation Modal */}
        {showProfileValidation && (
          <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 p-4">
            <div className="glass-card p-8 max-w-2xl w-full">
              <h2 className="text-2xl font-bold mb-6">Validate Student Profile</h2>
              
              <div className="space-y-6">
                <div>
                  <Label className="text-white">Overall Readiness Score (0-100)</Label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={validationData.readiness_score}
                    onChange={(e) => setValidationData({ ...validationData, readiness_score: parseInt(e.target.value) })}
                    className="w-full"
                  />
                  <div className="text-center text-2xl font-bold text-[#00F0FF] mt-2">{validationData.readiness_score}%</div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <Label className="text-white text-sm">Resume Quality</Label>
                    <select
                      value={validationData.resume_quality}
                      onChange={(e) => setValidationData({ ...validationData, resume_quality: parseInt(e.target.value) })}
                      className="w-full p-2 rounded bg-white/5 border border-white/10 text-white"
                    >
                      <option value="1">1 - Needs Work</option>
                      <option value="2">2 - Below Average</option>
                      <option value="3">3 - Average</option>
                      <option value="4">4 - Good</option>
                      <option value="5">5 - Excellent</option>
                    </select>
                  </div>
                  <div>
                    <Label className="text-white text-sm">Project Relevance</Label>
                    <select
                      value={validationData.project_relevance}
                      onChange={(e) => setValidationData({ ...validationData, project_relevance: parseInt(e.target.value) })}
                      className="w-full p-2 rounded bg-white/5 border border-white/10 text-white"
                    >
                      <option value="1">1 - Weak</option>
                      <option value="2">2 - Basic</option>
                      <option value="3">3 - Moderate</option>
                      <option value="4">4 - Strong</option>
                      <option value="5">5 - Exceptional</option>
                    </select>
                  </div>
                  <div>
                    <Label className="text-white text-sm">Skill Credibility</Label>
                    <select
                      value={validationData.skill_credibility}
                      onChange={(e) => setValidationData({ ...validationData, skill_credibility: parseInt(e.target.value) })}
                      className="w-full p-2 rounded bg-white/5 border border-white/10 text-white"
                    >
                      <option value="1">1 - Inflated</option>
                      <option value="2">2 - Questionable</option>
                      <option value="3">3 - Realistic</option>
                      <option value="4">4 - Credible</option>
                      <option value="5">5 - Verified</option>
                    </select>
                  </div>
                </div>

                <div>
                  <Label className="text-white">Constructive Feedback</Label>
                  <Textarea
                    value={validationData.feedback}
                    onChange={(e) => setValidationData({ ...validationData, feedback: e.target.value })}
                    placeholder="Share honest, actionable feedback..."
                    rows={4}
                    className="bg-white/5 border-white/10 text-white"
                  />
                </div>

                <div>
                  <Label className="text-white">Suggested Improvements (comma separated)</Label>
                  <Input
                    placeholder="Add production-scale projects, Learn distributed systems, Improve resume formatting"
                    onChange={(e) => setValidationData({ ...validationData, improvements: e.target.value.split(",").map(s => s.trim()) })}
                    className="bg-white/5 border-white/10 text-white"
                  />
                </div>
              </div>

              <div className="flex space-x-4 mt-8">
                <Button onClick={() => handleValidateProfile(validationData.student_id)} className="flex-1 bg-[#00F0FF] hover:bg-[#00F0FF]/90 text-black">
                  Submit Validation (+5 pts)
                </Button>
                <Button onClick={() => setShowProfileValidation(false)} variant="outline" className="flex-1 border-white/20">
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Trend Report Modal */}
        {showTrendForm && (
          <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-50 p-4 overflow-y-auto">
            <div className="glass-card p-8 max-w-3xl w-full my-8">
              <h2 className="text-3xl font-bold mb-2">Report Hiring Trends & Tech Shifts</h2>
              <p className="text-gray-400 mb-6">Flag industry changes that colleges need to know about</p>
              
              <div className="space-y-6 max-h-[60vh] overflow-y-auto pr-2">
                <div>
                  <Label className="text-white">Emerging / Trending Skills (comma separated)</Label>
                  <Input
                    placeholder="Kubernetes, Terraform, Rust, Vector Databases"
                    onChange={(e) => setTrendData({ ...trendData, trending_skills: e.target.value.split(",").map(s => s.trim()) })}
                    className="bg-white/5 border-white/10 text-white"
                  />
                  <p className="text-xs text-gray-500 mt-1">What's becoming must-have in 2025?</p>
                </div>

                <div>
                  <Label className="text-white">Tech Stack Shifts (comma separated)</Label>
                  <Input
                    placeholder="Moving from Java to Go, Migrating to microservices"
                    onChange={(e) => setTrendData({ ...trendData, tech_stack_shifts: e.target.value.split(",").map(s => s.trim()) })}
                    className="bg-white/5 border-white/10 text-white"
                  />
                </div>

                <div>
                  <Label className="text-white">New Tools Adopted (comma separated)</Label>
                  <Input
                    placeholder="GitHub Copilot, DataDog, ArgoCD"
                    onChange={(e) => setTrendData({ ...trendData, new_tools: e.target.value.split(",").map(s => s.trim()) })}
                    className="bg-white/5 border-white/10 text-white"
                  />
                </div>

                <div>
                  <Label className="text-white">Role Evolution / Changes</Label>
                  <Textarea
                    value={trendData.role_evolution}
                    onChange={(e) => setTrendData({ ...trendData, role_evolution: e.target.value })}
                    placeholder="Frontend engineers now need basic ML knowledge, DevOps merging with SRE..."
                    rows={3}
                    className="bg-white/5 border-white/10 text-white"
                  />
                </div>

                <div>
                  <Label className="text-white">Skills Becoming Obsolete (comma separated)</Label>
                  <Input
                    placeholder="jQuery, Bower, SVN"
                    onChange={(e) => setTrendData({ ...trendData, obsolete_skills: e.target.value.split(",").map(s => s.trim()) })}
                    className="bg-white/5 border-white/10 text-white"
                  />
                </div>

                <div>
                  <Label className="text-white">Skills Becoming Critical (comma separated)</Label>
                  <Input
                    placeholder="System Design, Production Debugging, Cross-team Communication"
                    onChange={(e) => setTrendData({ ...trendData, critical_skills: e.target.value.split(",").map(s => s.trim()) })}
                    className="bg-white/5 border-white/10 text-white"
                  />
                </div>
              </div>

              <div className="flex space-x-4 mt-8">
                <Button onClick={handleSubmitTrend} className="flex-1 bg-gradient-to-r from-[#7000FF] to-[#00F0FF] hover:opacity-90 text-lg py-6">
                  Submit Trend Alert (+15 pts)
                </Button>
                <Button onClick={() => setShowTrendForm(false)} variant="outline" className="flex-1 border-white/20 py-6">
                  Cancel
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
