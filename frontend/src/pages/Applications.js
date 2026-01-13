import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Target, LogOut, Building2, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function Applications({ user }) {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchApplications();
  }, []);

  const fetchApplications = async () => {
    const token = localStorage.getItem("token");
    try {
      const response = await fetch(`${API}/applications/my`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        setApplications(data);
      }
    } catch (error) {
      toast.error("Failed to load applications");
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "shortlisted":
        return "bg-green-500/20 text-green-400 border-green-500/30";
      case "under_review":
        return "bg-yellow-500/20 text-yellow-400 border-yellow-500/30";
      case "rejected":
        return "bg-red-500/20 text-red-400 border-red-500/30";
      default:
        return "bg-blue-500/20 text-blue-400 border-blue-500/30";
    }
  };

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
              <Link to="/applications" className="text-[#00F0FF]">Applications</Link>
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
        <div className="mb-8">
          <h1 className="text-4xl font-bold font-heading mb-2">My Applications</h1>
          <p className="text-gray-400 text-lg">Track your application status and feedback</p>
        </div>

        {loading ? (
          <div className="text-center py-12">Loading...</div>
        ) : applications.length === 0 ? (
          <div className="glass-card p-12 text-center">
            <Building2 className="w-16 h-16 mx-auto mb-4 text-gray-400" />
            <h2 className="text-2xl font-semibold mb-2">No Applications Yet</h2>
            <p className="text-gray-400 mb-6">Start applying to companies to track your progress</p>
            <Link to="/companies">
              <Button className="rounded-full bg-gradient-to-r from-[#00F0FF] to-[#FF0080] text-black font-semibold">
                Explore Companies
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {applications.map((app) => (
              <div key={app.id} className="glass-card p-6" data-testid={`application-${app.id}`}>
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center space-x-4">
                    <div className="w-16 h-16 rounded-lg bg-white flex items-center justify-center">
                      {app.company?.logo ? (
                        <img src={app.company.logo} alt={app.company.name} className="w-14 h-14 object-contain" />
                      ) : (
                        <Building2 className="w-8 h-8 text-gray-800" />
                      )}
                    </div>
                    <div>
                      <h3 className="text-2xl font-bold">{app.company?.name || "Company"}</h3>
                      <div className="flex items-center text-gray-400 mt-1">
                        <Calendar className="w-4 h-4 mr-2" />
                        Applied {new Date(app.applied_at).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className={`inline-block px-4 py-2 rounded-full text-sm font-medium border ${getStatusColor(app.status)}`}>
                      {app.status.replace("_", " ").toUpperCase()}
                    </span>
                    <div className="mt-2">
                      <span className="text-sm text-gray-400">Readiness Score: </span>
                      <span className="text-lg font-bold gradient-text">{app.readiness_score.toFixed(1)}%</span>
                    </div>
                  </div>
                </div>

                {app.feedback && (
                  <div className="mt-4 p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
                    <h4 className="font-semibold mb-2 text-red-400">Feedback</h4>
                    <p className="text-gray-300 text-sm leading-relaxed">{app.feedback}</p>
                  </div>
                )}

                {app.company && (
                  <div className="mt-4 flex gap-3">
                    <Link to={`/companies/${app.company.id}`}>
                      <Button variant="outline" size="sm" className="rounded-full border-white/20 text-white hover:bg-white/10">
                        View Company
                      </Button>
                    </Link>
                    <Link to={`/roadmap/${app.company.id}`}>
                      <Button variant="outline" size="sm" className="rounded-full border-white/20 text-white hover:bg-white/10">
                        Get Roadmap
                      </Button>
                    </Link>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}