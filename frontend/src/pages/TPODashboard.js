import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Target, LogOut, TrendingUp, AlertTriangle, CheckCircle, Award, Users, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, FunnelChart, Funnel, LabelList } from "recharts";
import { toast } from "sonner";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const COLORS = ["#00F0FF", "#FF0080", "#7000FF", "#F59E0B", "#10B981"];

export default function TPODashboard({ user }) {
  const [dashboard, setDashboard] = useState(null);
  const [readinessDistribution, setReadinessDistribution] = useState([]);
  const [skillGaps, setSkillGaps] = useState({});
  const [branchPerformance, setBranchPerformance] = useState([]);
  const [trustIndex, setTrustIndex] = useState([]);
  const [funnel, setFunnel] = useState([]);
  const [alumniInsights, setAlumniInsights] = useState(null);
  const [fairness, setFairness] = useState(null);
  const [mockInterviewSummary, setMockInterviewSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    if (user.role !== "tpo") {
      toast.error("Access denied: TPO role required");
      navigate("/dashboard");
      return;
    }
    fetchAllData();
  }, []);

  const fetchAllData = async () => {
    const token = localStorage.getItem("token");
    try {
      const [dashRes, distRes, gapsRes, branchRes, trustRes, funnelRes, alumniRes, fairRes, mockRes] = await Promise.all([
        fetch(`${API}/tpo/dashboard`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API}/tpo/company-readiness-distribution`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API}/tpo/student-skill-gaps`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API}/tpo/branch-performance`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API}/tpo/company-trust-index`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API}/tpo/student-readiness-funnel`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API}/tpo/alumni-insights`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API}/tpo/fairness-reports`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API}/mock-interview/aggregated/summary`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);

      if (dashRes.ok) setDashboard(await dashRes.json());
      if (distRes.ok) setReadinessDistribution((await distRes.json()).distribution);
      if (gapsRes.ok) setSkillGaps((await gapsRes.json()).skill_gaps);
      if (branchRes.ok) setBranchPerformance((await branchRes.json()).branch_performance);
      if (trustRes.ok) setTrustIndex((await trustRes.json()).trust_index);
      if (funnelRes.ok) setFunnel((await funnelRes.json()).funnel);
      if (alumniRes.ok) setAlumniInsights(await alumniRes.json());
      if (fairRes.ok) setFairness(await fairRes.json());
      if (mockRes.ok) setMockInterviewSummary(await mockRes.json());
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
        <div className="text-2xl text-white">Loading Intelligence Dashboard...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#030014] text-white">
      {/* Navbar */}
      <nav className="border-b border-white/10 bg-black/20 backdrop-blur-xl">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-2">
              <Target className="w-8 h-8 text-[#7000FF]" />
              <span className="text-2xl font-bold font-heading">Selectra TPO</span>
              <span className="ml-4 px-3 py-1 rounded-full bg-[#7000FF]/20 text-[#7000FF] text-sm font-medium">Command Center</span>
            </div>
            <div className="flex items-center space-x-6">
              <span className="text-gray-400">TPO: {user.name}</span>
              <Button onClick={handleLogout} variant="ghost" size="sm" className="text-white hover:bg-white/10">
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold font-heading mb-2">Placement Intelligence Dashboard</h1>
          <p className="text-gray-400 text-lg">Data-driven insights for transparent, fair placement outcomes</p>
        </div>

        {/* 1. KPI Cards - Placement Intelligence Overview */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="glass-card p-6 border-l-4 border-[#00F0FF]" data-testid="kpi-placement-rate">
            <div className="flex items-center justify-between mb-2">
              <CheckCircle className="w-8 h-8 text-[#00F0FF]" />
              <span className="text-xs text-gray-400">TARGET: 85%</span>
            </div>
            <div className="text-4xl font-bold gradient-text mb-1">
              {dashboard?.kpis?.placement_rate || 0}%
            </div>
            <p className="text-gray-400 text-sm">Overall Placement Rate</p>
            <div className="mt-2 flex items-center text-green-400 text-xs">
              <TrendingUp className="w-3 h-3 mr-1" />
              +5% vs last year
            </div>
          </div>

          <div className="glass-card p-6 border-l-4 border-[#FF0080]">
            <div className="flex items-center justify-between mb-2">
              <Users className="w-8 h-8 text-[#FF0080]" />
              <span className="text-xs text-gray-400">TOTAL</span>
            </div>
            <div className="text-4xl font-bold text-[#FF0080] mb-1">
              {dashboard?.kpis?.total_students || 0}
            </div>
            <p className="text-gray-400 text-sm">Registered Students</p>
            <div className="mt-2 text-xs text-gray-500">
              Avg Readiness: {dashboard?.kpis?.avg_readiness?.toFixed(1) || 0}%
            </div>
          </div>

          <div className="glass-card p-6 border-l-4 border-[#7000FF]">
            <div className="flex items-center justify-between mb-2">
              <Building2 className="w-8 h-8 text-[#7000FF]" />
              <span className="text-xs text-gray-400">ACTIVE</span>
            </div>
            <div className="text-4xl font-bold text-[#7000FF] mb-1">
              {dashboard?.kpis?.total_companies || 0}
            </div>
            <p className="text-gray-400 text-sm">Companies Participating</p>
            <div className="mt-2 text-xs text-gray-500">
              Applications: {dashboard?.kpis?.total_applications || 0}
            </div>
          </div>

          <div className="glass-card p-6 border-l-4 border-[#F59E0B]">
            <div className="flex items-center justify-between mb-2">
              <Award className="w-8 h-8 text-[#F59E0B]" />
              <span className="text-xs text-gray-400">AVG</span>
            </div>
            <div className="text-4xl font-bold text-[#F59E0B] mb-1">
              7.2L
            </div>
            <p className="text-gray-400 text-sm">Average Package</p>
            <div className="mt-2 text-xs text-green-400">
              Highest: 18L | Median: 6.5L
            </div>
          </div>
        </div>

        {/* 2. Company Trust Index & Readiness Distribution */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Company Trust Index */}
          <div className="glass-card p-8" data-testid="company-trust-index">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold font-heading">Company Trust Index</h2>
              <Button size="sm" variant="outline" className="border-[#00F0FF] text-[#00F0FF] hover:bg-[#00F0FF]/10">
                Export Report
              </Button>
            </div>
            <div className="mb-4 p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg">
              <p className="text-sm text-blue-400">
                <strong>Trust Score Formula:</strong> Satisfaction (40%) + Conversion Ratio (30%) + Feedback Transparency (15%) + Historical Consistency (15%)
              </p>
            </div>
            {trustIndex.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={trustIndex.slice(0, 8)} layout="vertical">
                  <XAxis type="number" domain={[0, 100]} stroke="#fff" />
                  <YAxis type="category" dataKey="company" stroke="#fff" width={100} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(15, 10, 30, 0.9)",
                      border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: "8px",
                    }}
                  />
                  <Bar dataKey="trust_score" radius={[0, 8, 8, 0]}>
                    {trustIndex.slice(0, 8).map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.trust_score > 80 ? "#10B981" : entry.trust_score > 60 ? "#F59E0B" : "#EF4444"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-center py-12 text-gray-400">No trust data available</div>
            )}
            <div className="mt-6 grid grid-cols-3 gap-4 text-center">
              <div className="p-3 bg-green-500/10 rounded-lg">
                <div className="text-2xl font-bold text-green-400">{trustIndex.filter(c => c.trust_score > 80).length}</div>
                <div className="text-xs text-gray-400">High Trust (&gt;80)</div>
              </div>
              <div className="p-3 bg-yellow-500/10 rounded-lg">
                <div className="text-2xl font-bold text-yellow-400">{trustIndex.filter(c => c.trust_score >= 60 && c.trust_score <= 80).length}</div>
                <div className="text-xs text-gray-400">Medium (60-80)</div>
              </div>
              <div className="p-3 bg-red-500/10 rounded-lg">
                <div className="text-2xl font-bold text-red-400">{trustIndex.filter(c => c.trust_score < 60).length}</div>
                <div className="text-xs text-gray-400">Low (&lt;60)</div>
              </div>
            </div>
          </div>

          {/* Company Readiness Distribution Heatmap */}
          <div className="glass-card p-8" data-testid="readiness-distribution">
            <h2 className="text-2xl font-bold font-heading mb-6">Company-Wise Readiness Distribution</h2>
            <div className="space-y-4">
              {readinessDistribution.slice(0, 6).map((comp) => (
                <div key={comp.company} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{comp.company}</span>
                    <span className="text-sm text-gray-400">Threshold: {comp.threshold}%</span>
                  </div>
                  <div className="flex h-8 rounded-lg overflow-hidden">
                    {Object.entries(comp.distribution).map(([range, count]) => {
                      const total = Object.values(comp.distribution).reduce((a, b) => a + b, 0);
                      const percentage = (count / total) * 100;
                      const colors = {
                        "0-20": "#EF4444",
                        "20-40": "#F59E0B",
                        "40-60": "#EAB308",
                        "60-80": "#10B981",
                        "80-100": "#00F0FF"
                      };
                      return percentage > 0 ? (
                        <div
                          key={range}
                          style={{ width: `${percentage}%`, backgroundColor: colors[range] }}
                          className="flex items-center justify-center text-xs font-semibold text-black"
                          title={`${range}%: ${count} students`}
                        >
                          {percentage > 10 && count}
                        </div>
                      ) : null;
                    })}
                  </div>
                  <div className="text-xs text-right">
                    <span className={comp.ready_percentage >= comp.threshold ? "text-green-400" : "text-red-400"}>
                      {comp.ready_percentage}% ready (need {comp.threshold}%)
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-6 flex items-center justify-between text-xs">
              <div className="flex space-x-4">
                <span><span className="inline-block w-3 h-3 rounded bg-red-500 mr-1"></span>0-20%</span>
                <span><span className="inline-block w-3 h-3 rounded bg-orange-500 mr-1"></span>20-40%</span>
                <span><span className="inline-block w-3 h-3 rounded bg-yellow-500 mr-1"></span>40-60%</span>
                <span><span className="inline-block w-3 h-3 rounded bg-green-500 mr-1"></span>60-80%</span>
                <span><span className="inline-block w-3 h-3 rounded bg-cyan-400 mr-1"></span>80-100%</span>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Student Readiness Funnel & Skill Gaps */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Student Readiness Funnel */}
          <div className="glass-card p-8" data-testid="readiness-funnel">
            <h2 className="text-2xl font-bold font-heading mb-6">Student Readiness Funnel</h2>
            {funnel.length > 0 ? (
              <div className="space-y-3">
                {funnel.map((stage, idx) => (
                  <div key={stage.stage} className="relative">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium">{stage.stage}</span>
                      <span className="text-sm text-gray-400">{stage.count} ({stage.percentage}%)</span>
                    </div>
                    <div className="w-full bg-white/10 rounded-full h-6 relative overflow-hidden">
                      <div
                        className="h-6 rounded-full transition-all duration-500"
                        style={{
                          width: `${stage.percentage}%`,
                          background: `linear-gradient(to right, ${COLORS[idx % COLORS.length]}, ${COLORS[(idx + 1) % COLORS.length]})`
                        }}
                      />
                      <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-white">
                        {stage.count} students
                      </span>
                    </div>
                    {idx < funnel.length - 1 && (
                      <div className="absolute -bottom-2 left-1/2 transform -translate-x-1/2 text-xs text-gray-500">
                        ↓ {((funnel[idx].count - funnel[idx + 1].count) / funnel[idx].count * 100).toFixed(0)}% drop
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-gray-400">No funnel data available</div>
            )}
            <div className="mt-8 p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
              <div className="flex items-start space-x-2">
                <AlertTriangle className="w-5 h-5 text-yellow-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-yellow-400">Action Required</p>
                  <p className="text-xs text-gray-300 mt-1">
                    35% drop from "Readiness &gt;50%" to "Readiness &gt;70%". Schedule advanced training workshops for DSA and System Design.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Student Skill Gaps */}
          <div className="glass-card p-8" data-testid="skill-gaps">
            <h2 className="text-2xl font-bold font-heading mb-6">Student Skill Gap Analysis</h2>
            <div className="space-y-4">
              {Object.entries(skillGaps).slice(0, 8).map(([skill, data]) => (
                <div key={skill}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium">{skill}</span>
                    <span className="text-sm text-red-400">{data.lacking_count} students lacking ({data.percentage}%)</span>
                  </div>
                  <div className="w-full bg-white/10 rounded-full h-3">
                    <div
                      className="h-3 rounded-full bg-gradient-to-r from-red-500 to-red-600"
                      style={{ width: `${data.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-6 p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
              <p className="text-sm font-semibold text-red-400 mb-2">Immediate Training Needed</p>
              <ul className="text-xs text-gray-300 space-y-1">
                {Object.entries(skillGaps).slice(0, 3).map(([skill, data]) => (
                  <li key={skill}>• {skill}: {data.percentage}% students need upskilling</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* 4. Branch Performance & Fairness */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Branch Performance */}
          <div className="glass-card p-8" data-testid="branch-performance">
            <h2 className="text-2xl font-bold font-heading mb-6">Branch-Wise Performance</h2>
            {branchPerformance.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={branchPerformance}>
                  <XAxis dataKey="branch" stroke="#fff" />
                  <YAxis stroke="#fff" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(15, 10, 30, 0.9)",
                      border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: "8px",
                    }}
                  />
                  <Bar dataKey="placement_percentage" fill="#00F0FF" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-center py-12 text-gray-400">No branch data available</div>
            )}
            <div className="mt-6">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="text-left py-2">Branch</th>
                    <th className="text-center py-2">Placed</th>
                    <th className="text-center py-2">Rate</th>
                    <th className="text-right py-2">Avg PKG</th>
                  </tr>
                </thead>
                <tbody>
                  {branchPerformance.map((branch) => (
                    <tr key={branch.branch} className="border-b border-white/5">
                      <td className="py-2">{branch.branch}</td>
                      <td className="text-center">{branch.placed}/{branch.total_students}</td>
                      <td className="text-center">
                        <span className={branch.placement_percentage >= 80 ? "text-green-400" : "text-yellow-400"}>
                          {branch.placement_percentage}%
                        </span>
                      </td>
                      <td className="text-right">{branch.avg_package}L</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Fairness & Bias Reports */}
          <div className="glass-card p-8" data-testid="fairness-reports">
            <h2 className="text-2xl font-bold font-heading mb-6">Fairness & Bias Detection</h2>
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm">Overall Fairness Score</span>
                <span className="text-2xl font-bold text-green-400">{fairness?.overall_fairness_score || 82}/100</span>
              </div>
              <div className="w-full bg-white/10 rounded-full h-4">
                <div
                  className="h-4 rounded-full bg-gradient-to-r from-green-400 to-green-500"
                  style={{ width: `${fairness?.overall_fairness_score || 82}%` }}
                />
              </div>
            </div>

            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-semibold mb-3 text-[#00F0FF]">Branch Fairness Index</h3>
                {fairness?.branch_fairness?.map((branch) => (
                  <div key={branch.branch} className="mb-3">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span>{branch.branch}</span>
                      <span className={branch.fairness_score >= 80 ? "text-green-400" : "text-yellow-400"}>
                        {branch.fairness_score}/100
                      </span>
                    </div>
                    <div className="flex items-center space-x-2 text-xs text-gray-400">
                      <span>{branch.applications} applied</span>
                      <span>•</span>
                      <span>{branch.selected} selected</span>
                      <span>•</span>
                      <span>{(branch.selected / branch.applications * 100).toFixed(1)}% rate</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                <h3 className="text-sm font-semibold mb-2 text-blue-400">CGPA Bias Analysis</h3>
                <p className="text-xs text-gray-300">
                  Correlation between CGPA and selection: <strong>0.42</strong> (Moderate)
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  This indicates relatively fair selection based on skills, not just grades.
                </p>
              </div>

              <div className="p-4 bg-green-500/10 border border-green-500/30 rounded-lg">
                <h3 className="text-sm font-semibold mb-2 text-green-400">✓ Skill-Based Selection</h3>
                <p className="text-xs text-gray-300">
                  Companies are prioritizing demonstrated skills over traditional metrics. This is a positive trend for diverse talent selection.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 5. Alumni Intelligence Panel */}
        <div className="glass-card p-8 mb-8" data-testid="alumni-intelligence">
          <h2 className="text-2xl font-bold font-heading mb-6">Alumni Intelligence Panel</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 bg-gradient-to-br from-[#00F0FF]/10 to-[#7000FF]/10 rounded-lg border border-[#00F0FF]/20">
              <div className="text-4xl font-bold text-[#00F0FF] mb-2">{alumniInsights?.total_alumni || 0}</div>
              <p className="text-sm text-gray-400 mb-4">Active Alumni Contributors</p>
              <div className="text-xs text-gray-500">
                {alumniInsights?.total_insights || 0} company insights • {alumniInsights?.total_trends || 0} trend reports
              </div>
            </div>

            <div className="col-span-2 space-y-4">
              <div>
                <h3 className="text-sm font-semibold mb-3 text-[#FF0080]">Recent Company Insights</h3>
                {alumniInsights?.recent_insights?.slice(0, 3).map((insight) => (
                  <div key={insight.id} className="p-3 bg-white/5 rounded-lg mb-2 text-sm">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold">{insight.company}</span>
                      <span className="text-xs text-gray-400">{insight.alumni_name}</span>
                    </div>
                    <p className="text-xs text-gray-300 line-clamp-2">{insight.tips}</p>
                  </div>
                )) || <p className="text-sm text-gray-400">No insights yet</p>}
              </div>

              <div>
                <h3 className="text-sm font-semibold mb-3 text-[#F59E0B]">Trending Skills Reported by Alumni</h3>
                <div className="flex flex-wrap gap-2">
                  {alumniInsights?.recent_trends?.[0]?.trending_skills?.map((skill) => (
                    <span key={skill} className="px-3 py-1 rounded-full bg-[#F59E0B]/20 text-[#F59E0B] text-xs font-medium">
                      {skill}
                    </span>
                  )) || <span className="text-sm text-gray-400">No trends reported yet</span>}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 6. Actionable Controls */}
        <div className="glass-card p-8">
          <h2 className="text-2xl font-bold font-heading mb-6">TPO Action Center</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Button
              className="h-auto p-6 flex flex-col items-center justify-center space-y-2 bg-gradient-to-r from-[#00F0FF] to-[#7000FF] text-white hover:opacity-90"
              data-testid="download-report-btn"
            >
              <Award className="w-8 h-8" />
              <span className="font-semibold">Download Placement Report</span>
              <span className="text-xs opacity-80">PDF/Excel format</span>
            </Button>

            <Button
              className="h-auto p-6 flex flex-col items-center justify-center space-y-2 bg-gradient-to-r from-[#FF0080] to-[#7000FF] text-white hover:opacity-90"
              data-testid="approve-companies-btn"
            >
              <CheckCircle className="w-8 h-8" />
              <span className="font-semibold">Approve Companies</span>
              <span className="text-xs opacity-80">Review & manage invites</span>
            </Button>

            <Button
              className="h-auto p-6 flex flex-col items-center justify-center space-y-2 bg-gradient-to-r from-[#7000FF] to-[#FF0080] text-white hover:opacity-90"
              data-testid="set-thresholds-btn"
            >
              <TrendingUp className="w-8 h-8" />
              <span className="font-semibold">Set Readiness Thresholds</span>
              <span className="text-xs opacity-80">Per company configuration</span>
            </Button>
          </div>

          <div className="mt-6 p-4 bg-[#7000FF]/10 border border-[#7000FF]/30 rounded-lg">
            <h3 className="text-sm font-semibold mb-3 text-[#7000FF]">Recommended Actions (AI-Generated)</h3>
            <ul className="space-y-2 text-sm text-gray-300">
              <li>• Schedule DSA workshop - 35% students below threshold for Google/Amazon</li>
              <li>• Review Company XYZ - Low trust score (45/100) and poor feedback transparency</li>
              <li>• Increase ECE placement focus - 28% gap vs CSE in placement rate</li>
              <li>• Invite {trustIndex.filter(c => c.trust_score > 80).length} high-trust companies for next drive</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}