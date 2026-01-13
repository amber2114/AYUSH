import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { Target, LogOut, ArrowLeft, TrendingUp, FileText, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend } from "recharts";
import { toast } from "sonner";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const COLORS = ["#00F0FF", "#FF0080", "#7000FF", "#F59E0B"];

export default function CompanyDetail({ user }) {
  const { id } = useParams();
  const [company, setCompany] = useState(null);
  const [match, setMatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    fetchData();
  }, [id]);

  const fetchData = async () => {
    const token = localStorage.getItem("token");
    try {
      const [companyRes, matchRes] = await Promise.all([
        fetch(`${API}/companies/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API}/companies/${id}/match`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      if (companyRes.ok) {
        const data = await companyRes.json();
        setCompany(data);
      }

      if (matchRes.ok) {
        const data = await matchRes.json();
        setMatch(data);
      }
    } catch (error) {
      toast.error("Failed to load company details");
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async () => {
    if (!user.resume_id) {
      toast.error("Please upload your resume first");
      navigate("/profile");
      return;
    }

    setApplying(true);
    const token = localStorage.getItem("token");
    try {
      const response = await fetch(`${API}/applications?company_id=${id}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        toast.success("Application submitted!");
        navigate("/applications");
      } else {
        const error = await response.json();
        toast.error(error.detail || "Failed to apply");
      }
    } catch (error) {
      toast.error("An error occurred");
    } finally {
      setApplying(false);
    }
  };

  const handleGenerateRoadmap = () => {
    navigate(`/roadmap/${id}`);
  };

  const handleMockInterview = () => {
    navigate(`/interview/${id}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#030014] flex items-center justify-center">
        <div className="text-2xl text-white">Loading...</div>
      </div>
    );
  }

  const dnaData = Object.entries(company.dna).map(([name, value]) => ({
    name,
    value,
  }));

  return (
    <div className="min-h-screen bg-[#030014] text-white">
      <nav className="border-b border-white/10 bg-black/20 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <Link to="/dashboard" className="flex items-center space-x-2">
              <Target className="w-8 h-8 text-[#00F0FF]" />
              <span className="text-2xl font-bold font-heading">Selectra</span>
            </Link>
            <div className="flex items-center space-x-6">
              <Link to="/dashboard" className="hover:text-[#00F0FF] transition-colors">Dashboard</Link>
              <Link to="/companies" className="text-[#00F0FF]">Companies</Link>
              <Link to="/applications" className="hover:text-[#00F0FF] transition-colors">Applications</Link>
              <Link to="/analytics" className="hover:text-[#00F0FF] transition-colors">Analytics</Link>
              <Link to="/profile" className="hover:text-[#00F0FF] transition-colors">Profile</Link>
              <Button onClick={() => { localStorage.removeItem("token"); window.location.href = "/"; }} variant="ghost" size="sm" className="text-white hover:bg-white/10">
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <Button
          onClick={() => navigate(-1)}
          variant="ghost"
          className="mb-6 text-white hover:bg-white/10"
          data-testid="back-btn"
        >
          <ArrowLeft className="mr-2 w-4 h-4" /> Back
        </Button>

        {/* Company Header */}
        <div className="glass-card p-8 mb-8">
          <div className="flex items-start justify-between">
            <div className="flex items-center space-x-6">
              <div className="w-24 h-24 rounded-lg bg-white flex items-center justify-center">
                <img src={company.logo} alt={company.name} className="w-20 h-20 object-contain" />
              </div>
              <div>
                <h1 className="text-4xl font-bold font-heading mb-2">{company.name}</h1>
                <p className="text-gray-400 text-lg mb-2">{company.roles.join(" | ")}</p>
                <p className="text-gray-300">{company.description}</p>
              </div>
            </div>
            <div className="text-right">
              <div className="text-sm text-gray-400 mb-1">Match Score</div>
              <div className="text-5xl font-bold gradient-text">{match?.match_score || 0}%</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* DNA Breakdown */}
          <div className="glass-card p-8" data-testid="dna-breakdown-card">
            <h2 className="text-2xl font-bold font-heading mb-6">Company DNA Breakdown</h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={dnaData}>
                <XAxis dataKey="name" stroke="#fff" />
                <YAxis stroke="#fff" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "rgba(15, 10, 30, 0.9)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: "8px",
                  }}
                />
                <Bar dataKey="value" fill="#00F0FF" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Skill Gap Analysis */}
          <div className="glass-card p-8" data-testid="skill-gap-card">
            <h2 className="text-2xl font-bold font-heading mb-6">Your Skill Gap</h2>
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-gray-400 mb-2">Matched Skills ({match?.matched_skills?.length || 0})</h3>
                <div className="flex flex-wrap gap-2">
                  {match?.matched_skills?.map((skill) => (
                    <span key={skill} className="px-3 py-1 rounded-full bg-green-500/20 text-green-400 text-sm">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-gray-400 mb-2">Skills to Develop ({match?.skill_gaps?.length || 0})</h3>
                <div className="flex flex-wrap gap-2">
                  {match?.skill_gaps?.map((skill) => (
                    <span key={skill} className="px-3 py-1 rounded-full bg-red-500/20 text-red-400 text-sm">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            
            <div className="mt-6 pt-6 border-t border-white/10">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm text-gray-400">Readiness for {company.name}</span>
                <span className="font-bold">{match?.match_score || 0}%</span>
              </div>
              <Progress value={match?.match_score || 0} className="h-3" />
              <div className="mt-2 text-sm text-gray-400">
                Threshold: {company.readiness_threshold}%
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Button
            onClick={handleApply}
            disabled={applying}
            className="rounded-full bg-gradient-to-r from-[#00F0FF] to-[#FF0080] text-black font-semibold text-lg py-6 hover:opacity-90 transition-opacity"
            data-testid="apply-btn"
          >
            <FileText className="mr-2" />
            {applying ? "Applying..." : "Apply Now"}
          </Button>
          <Button
            onClick={handleGenerateRoadmap}
            variant="outline"
            className="rounded-full border-white/20 text-white hover:bg-white/10 text-lg py-6"
            data-testid="generate-roadmap-btn"
          >
            <TrendingUp className="mr-2" />
            Generate Roadmap
          </Button>
          <Button
            onClick={handleMockInterview}
            variant="outline"
            className="rounded-full border-white/20 text-white hover:bg-white/10 text-lg py-6"
            data-testid="mock-interview-btn"
          >
            <MessageSquare className="mr-2" />
            Mock Interview
          </Button>
        </div>
      </div>
    </div>
  );
}