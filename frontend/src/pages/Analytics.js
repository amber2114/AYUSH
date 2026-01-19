import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Target, LogOut, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from "recharts";
import { toast } from "sonner";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function Analytics({ user }) {
  const [readiness, setReadiness] = useState(null);
  const [progress, setProgress] = useState([]);
  const [skills, setSkills] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    const token = localStorage.getItem("token");
    try {
      const [readinessRes, progressRes, skillsRes] = await Promise.all([
        fetch(`${API}/analytics/readiness`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API}/analytics/progress`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API}/analytics/skills`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      if (readinessRes.ok) {
        const data = await readinessRes.json();
        setReadiness(data);
      }

      if (progressRes.ok) {
        const data = await progressRes.json();
        setProgress(data.progress);
      }

      if (skillsRes.ok) {
        const data = await skillsRes.json();
        setSkills(data.skills);
      }
    } catch (error) {
      toast.error("Failed to load analytics");
    } finally {
      setLoading(false);
    }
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
            <Link to="/dashboard" className="flex items-center space-x-2">
              <Target className="w-8 h-8 text-[#00F0FF]" />
              <span className="text-2xl font-bold font-heading">Selectra</span>
            </Link>
            <div className="flex items-center space-x-6">
              <Link to="/dashboard" className="hover:text-[#00F0FF] transition-colors">Dashboard</Link>
              <Link to="/companies" className="hover:text-[#00F0FF] transition-colors">Companies</Link>
              <Link to="/applications" className="hover:text-[#00F0FF] transition-colors">Applications</Link>
              <Link to="/analytics" className="text-[#00F0FF]">Analytics</Link>
              <Link to="/profile" className="hover:text-[#00F0FF] transition-colors">Profile</Link>
              <Button onClick={() => { localStorage.removeItem("token"); window.location.href = "/"; }} variant="ghost" size="sm" className="text-white hover:bg-white/10">
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-8">
          <h1 className="text-4xl font-bold font-heading mb-2">Analytics Dashboard</h1>
          <p className="text-gray-400 text-lg">Track your progress and skill development</p>
        </div>

        {/* Overall Readiness */}
        <div className="glass-card p-8 mb-8">
          <h2 className="text-2xl font-bold font-heading mb-6">Overall Readiness Score</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="text-center">
              <div className="text-5xl font-bold gradient-text mb-2">{readiness?.overall_score || 0}</div>
              <p className="text-gray-400">Overall Score</p>
            </div>
            <div className="text-center">
              <div className="text-4xl font-bold text-[#00F0FF] mb-2">{readiness?.resume_score || 0}</div>
              <p className="text-gray-400">Resume Quality</p>
            </div>
            <div className="text-center">
              <div className="text-4xl font-bold text-[#FF0080] mb-2">{readiness?.skill_score || 0}</div>
              <p className="text-gray-400">Skill Completeness</p>
            </div>
            <div className="text-center">
              <div className="text-4xl font-bold text-[#7000FF] mb-2">{readiness?.interview_score || 0}</div>
              <p className="text-gray-400">Interview Performance</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Progress Over Time */}
          <div className="glass-card p-8" data-testid="progress-chart">
            <h2 className="text-2xl font-bold font-heading mb-6">Progress Over Time</h2>
            {progress.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={progress}>
                  <XAxis dataKey="date" stroke="#fff" />
                  <YAxis stroke="#fff" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(15, 10, 30, 0.9)",
                      border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: "8px",
                    }}
                  />
                  <Line type="monotone" dataKey="score" stroke="#00F0FF" strokeWidth={3} dot={{ fill: "#00F0FF" }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-64 text-gray-400">
                <div className="text-center">
                  <TrendingUp className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <p>No progress data yet</p>
                  <p className="text-sm">Apply to companies to track your progress</p>
                </div>
              </div>
            )}
          </div>

          {/* Skills Radar */}
          <div className="glass-card p-8" data-testid="skills-radar">
            <h2 className="text-2xl font-bold font-heading mb-6">Skills Mastery</h2>
            {skills.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <RadarChart data={skills}>
                  <PolarGrid stroke="rgba(255,255,255,0.1)" />
                  <PolarAngleAxis dataKey="skill" stroke="#fff" />
                  <PolarRadiusAxis angle={90} domain={[0, 100]} stroke="#fff" />
                  <Radar name="Current Level" dataKey="current_level" stroke="#00F0FF" fill="#00F0FF" fillOpacity={0.3} />
                  <Radar name="Target Level" dataKey="target_level" stroke="#FF0080" fill="#FF0080" fillOpacity={0.1} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(15, 10, 30, 0.9)",
                      border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: "8px",
                    }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-64 text-gray-400">
                <div className="text-center">
                  <Target className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <p>No skills data yet</p>
                  <p className="text-sm">Upload your resume to see skill analysis</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Top Skills to Develop */}
        {skills.length > 0 && (
          <div className="glass-card p-8">
            <h2 className="text-2xl font-bold font-heading mb-6">Top Skills to Develop</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[...skills]
                .sort((a, b) => a.current_level - b.current_level)
                .slice(0, 6)
                .map((skill) => (
                  <div key={skill.skill} className="p-4 bg-white/5 rounded-lg">
                    <div className="flex justify-between items-center mb-2">
                      <span className="font-semibold">{skill.skill}</span>
                      <span className="text-sm text-gray-400">
                        {skill.current_level}% → {skill.target_level}%
                      </span>
                    </div>
                    <div className="w-full bg-white/10 rounded-full h-2">
                      <div
                        className="bg-gradient-to-r from-[#00F0FF] to-[#FF0080] h-2 rounded-full transition-all duration-500"
                        style={{ width: `${skill.current_level}%` }}
                      />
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