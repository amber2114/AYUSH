import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Target, LogOut, FileText, Send, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const COLORS = ["#00F0FF", "#FF0080", "#7000FF", "#F59E0B"];

export default function CompanyDashboard({ user }) {
  const [dashboard, setDashboard] = useState(null);
  const [showPreDriveForm, setShowPreDriveForm] = useState(false);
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
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    if (user.role !== "company") {
      toast.error("Access denied: Company role required");
      navigate("/dashboard");
      return;
    }
    fetchDashboard();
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
        toast.success("Pre-drive form submitted successfully!");
        setShowPreDriveForm(false);
        fetchDashboard();
      } else {
        toast.error("Failed to submit form");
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

  const dnaData = dashboard?.dna_profile ? Object.entries(dashboard.dna_profile).map(([name, value]) => ({ name, value })) : [];

  return (
    <div className="min-h-screen bg-[#030014] text-white">
      <nav className="border-b border-white/10 bg-black/20 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-2">
              <Target className="w-8 h-8 text-[#00F0FF]" />
              <span className="text-2xl font-bold font-heading">Selectra Company</span>
            </div>
            <div className="flex items-center space-x-6">
              <span className="text-gray-400">{user.company_name || user.name}</span>
              <Button onClick={handleLogout} variant="ghost" size="sm" className="text-white hover:bg-white/10">
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-8">
          <h1 className="text-4xl font-bold font-heading mb-2">Company Dashboard</h1>
          <p className="text-gray-400 text-lg">Manage your placement drives and view analytics</p>
        </div>

        {/* Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="glass-card p-6">
            <div className="text-3xl font-bold gradient-text mb-2">{dashboard?.metrics?.total_drives || 0}</div>
            <p className="text-gray-400 text-sm">Total Drives</p>
          </div>
          <div className="glass-card p-6">
            <div className="text-3xl font-bold text-[#00F0FF] mb-2">{dashboard?.metrics?.total_applications || 0}</div>
            <p className="text-gray-400 text-sm">Applications Received</p>
          </div>
          <div className="glass-card p-6">
            <div className="text-3xl font-bold text-[#FF0080] mb-2">{dashboard?.metrics?.shortlisted || 0}</div>
            <p className="text-gray-400 text-sm">Shortlisted</p>
          </div>
          <div className="glass-card p-6">
            <div className="text-3xl font-bold text-[#F59E0B] mb-2">{dashboard?.metrics?.trust_index?.toFixed(0) || 0}</div>
            <p className="text-gray-400 text-sm">Trust Score</p>
          </div>
        </div>

        {/* Company DNA */}
        {dnaData.length > 0 && (
          <div className="glass-card p-8 mb-8">
            <h2 className="text-2xl font-bold font-heading mb-6">Your Company DNA Profile</h2>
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
                {dnaData.map((item, index) => (
                  <div key={item.name} className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <div className="w-4 h-4 rounded" style={{ backgroundColor: COLORS[index % COLORS.length] }}></div>
                      <span>{item.name}</span>
                    </div>
                    <span className="font-semibold">{item.value}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Button
            onClick={() => setShowPreDriveForm(true)}
            className="h-32 text-lg bg-gradient-to-r from-[#00F0FF] to-[#7000FF] hover:opacity-90"
          >
            <FileText className="mr-2" />
            Submit Pre-Drive Form
          </Button>
          <Button
            className="h-32 text-lg bg-gradient-to-r from-[#FF0080] to-[#7000FF] hover:opacity-90"
          >
            <Send className="mr-2" />
            Submit Post-Drive Feedback
          </Button>
        </div>

        {/* Pre-Drive Form Modal */}
        {showPreDriveForm && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
            <div className="glass-card p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <h2 className="text-2xl font-bold mb-6">Pre-Placement Drive Form</h2>
              <div className="space-y-6">
                <div>
                  <Label className="text-white">Role Name</Label>
                  <Input
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    placeholder="Backend Engineer"
                    className="bg-white/5 border-white/10 text-white"
                  />
                </div>
                <div>
                  <Label className="text-white">Team</Label>
                  <Input
                    value={formData.team}
                    onChange={(e) => setFormData({ ...formData, team: e.target.value })}
                    placeholder="Payments Team"
                    className="bg-white/5 border-white/10 text-white"
                  />
                </div>
                <div>
                  <Label className="text-white">Must-Have Skills (comma separated)</Label>
                  <Input
                    placeholder="Python, DSA, System Design"
                    onChange={(e) => setFormData({ ...formData, must_have_skills: e.target.value.split(",").map(s => s.trim()) })}
                    className="bg-white/5 border-white/10 text-white"
                  />
                </div>
                <div>
                  <Label className="text-white">Number of Positions</Label>
                  <Input
                    type="number"
                    value={formData.positions}
                    onChange={(e) => setFormData({ ...formData, positions: parseInt(e.target.value) })}
                    className="bg-white/5 border-white/10 text-white"
                  />
                </div>
                <div>
                  <Label className="text-white">Application Deadline</Label>
                  <Input
                    type="date"
                    value={formData.deadline}
                    onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                    className="bg-white/5 border-white/10 text-white"
                  />
                </div>
                <div className="flex space-x-4">
                  <Button onClick={handleSubmitPreDrive} className="flex-1 bg-gradient-to-r from-[#00F0FF] to-[#FF0080] hover:opacity-90">
                    Submit Form
                  </Button>
                  <Button onClick={() => setShowPreDriveForm(false)} variant="outline" className="flex-1 border-white/20">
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