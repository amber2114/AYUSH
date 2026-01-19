import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Target, LogOut, MessageSquare, Award, TrendingUp, Users, FileCheck, Briefcase, AlertCircle, CheckCircle2, Star, TrendingDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function AlumniDashboard({ user }) {
  const [dashboard, setDashboard] = useState(null);
  const [showInsightForm, setShowInsightForm] = useState(false);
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
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    if (user.role !== "alumni") {
      toast.error("Access denied: Alumni role required");
      navigate("/dashboard");
      return;
    }
    fetchDashboard();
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
        toast.success("Insight submitted successfully! +10 impact points");
        setShowInsightForm(false);
        fetchDashboard();
      } else {
        toast.error("Failed to submit insight");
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
        <div className="text-2xl text-white">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#030014] text-white">
      <nav className="border-b border-white/10 bg-black/20 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-2">
              <Target className="w-8 h-8 text-[#F59E0B]" />
              <span className="text-2xl font-bold font-heading">Selectra Alumni</span>
            </div>
            <div className="flex items-center space-x-6">
              <span className="text-gray-400">{user.name}</span>
              <Button onClick={handleLogout} variant="ghost" size="sm" className="text-white hover:bg-white/10">
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-8">
          <h1 className="text-4xl font-bold font-heading mb-2">Alumni Dashboard</h1>
          <p className="text-gray-400 text-lg">Share your experience and help current students</p>
        </div>

        {/* Impact Score */}
        <div className="glass-card p-8 mb-8 bg-gradient-to-r from-[#F59E0B]/10 to-[#FF0080]/10 border border-[#F59E0B]/30">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-3xl font-bold mb-2">Your Impact Score</h2>
              <p className="text-gray-400">You've helped {dashboard?.contributions?.total || 0} students with your insights</p>
            </div>
            <div className="text-6xl font-bold gradient-text">{dashboard?.impact_score || 0}</div>
          </div>
        </div>

        {/* Contributions */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="glass-card p-6">
            <MessageSquare className="w-8 h-8 text-[#00F0FF] mb-4" />
            <div className="text-3xl font-bold text-[#00F0FF] mb-2">{dashboard?.contributions?.insights || 0}</div>
            <p className="text-gray-400 text-sm">Company Insights</p>
          </div>
          <div className="glass-card p-6">
            <Users className="w-8 h-8 text-[#FF0080] mb-4" />
            <div className="text-3xl font-bold text-[#FF0080] mb-2">{dashboard?.contributions?.validations || 0}</div>
            <p className="text-gray-400 text-sm">Profiles Validated</p>
          </div>
          <div className="glass-card p-6">
            <TrendingUp className="w-8 h-8 text-[#F59E0B] mb-4" />
            <div className="text-3xl font-bold text-[#F59E0B] mb-2">{dashboard?.contributions?.trends || 0}</div>
            <p className="text-gray-400 text-sm">Trend Reports</p>
          </div>
        </div>

        {/* Actions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <Button
            onClick={() => setShowInsightForm(true)}
            className="h-32 text-lg bg-gradient-to-r from-[#F59E0B] to-[#FF0080] hover:opacity-90"
          >
            <MessageSquare className="mr-2" />
            Share Company Insights
          </Button>
          <Button
            className="h-32 text-lg bg-gradient-to-r from-[#00F0FF] to-[#7000FF] hover:opacity-90"
          >
            <Users className="mr-2" />
            Validate Student Profiles
          </Button>
        </div>

        {/* Leaderboard */}
        <div className="glass-card p-8">
          <h2 className="text-2xl font-bold font-heading mb-6">Top Alumni Contributors</h2>
          <div className="space-y-4">
            {dashboard?.leaderboard?.map((alumni, index) => (
              <div key={index} className="flex items-center justify-between p-4 bg-white/5 rounded-lg">
                <div className="flex items-center space-x-4">
                  <div className="text-2xl font-bold text-gray-400">#{index + 1}</div>
                  <div>
                    <div className="font-semibold">{alumni.name}</div>
                    <div className="text-sm text-gray-400">Impact Score: {alumni.readiness_score}</div>
                  </div>
                </div>
                {index < 3 && <Award className={`w-8 h-8 ${index === 0 ? 'text-[#F59E0B]' : index === 1 ? 'text-gray-300' : 'text-[#CD7F32]'}`} />}
              </div>
            ))}
          </div>
        </div>

        {/* Insight Form Modal */}
        {showInsightForm && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
            <div className="glass-card p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <h2 className="text-2xl font-bold mb-6">Share Your Company Experience</h2>
              <div className="space-y-6">
                <div>
                  <Label className="text-white">Company Name</Label>
                  <Input
                    value={insightData.company}
                    onChange={(e) => setInsightData({ ...insightData, company: e.target.value })}
                    placeholder="Google"
                    className="bg-white/5 border-white/10 text-white"
                  />
                </div>
                <div>
                  <Label className="text-white">Your Role</Label>
                  <Input
                    value={insightData.role}
                    onChange={(e) => setInsightData({ ...insightData, role: e.target.value })}
                    placeholder="Software Engineer"
                    className="bg-white/5 border-white/10 text-white"
                  />
                </div>
                <div>
                  <Label className="text-white">Skills Actually Used Daily (comma separated)</Label>
                  <Input
                    placeholder="Python, Kubernetes, AWS, System Design"
                    onChange={(e) => setInsightData({ ...insightData, actual_skills_used: e.target.value.split(",").map(s => s.trim()) })}
                    className="bg-white/5 border-white/10 text-white"
                  />
                </div>
                <div>
                  <Label className="text-white">Interview Difficulty (1-10)</Label>
                  <Input
                    type="number"
                    min="1"
                    max="10"
                    value={insightData.interview_difficulty}
                    onChange={(e) => setInsightData({ ...insightData, interview_difficulty: parseFloat(e.target.value) })}
                    className="bg-white/5 border-white/10 text-white"
                  />
                </div>
                <div>
                  <Label className="text-white">Tips for Students Targeting This Company</Label>
                  <Textarea
                    value={insightData.tips}
                    onChange={(e) => setInsightData({ ...insightData, tips: e.target.value })}
                    placeholder="Share practical advice..."
                    rows={4}
                    className="bg-white/5 border-white/10 text-white"
                  />
                </div>
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={insightData.recommend}
                    onChange={(e) => setInsightData({ ...insightData, recommend: e.target.checked })}
                    className="w-4 h-4"
                  />
                  <Label className="text-white">I would recommend this company to juniors</Label>
                </div>
                <div className="flex space-x-4">
                  <Button onClick={handleSubmitInsight} className="flex-1 bg-gradient-to-r from-[#F59E0B] to-[#FF0080] hover:opacity-90">
                    Submit Insight (+10 pts)
                  </Button>
                  <Button onClick={() => setShowInsightForm(false)} variant="outline" className="flex-1 border-white/20">
                    Cancel
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}