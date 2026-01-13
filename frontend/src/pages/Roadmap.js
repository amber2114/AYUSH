import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Target, LogOut, ArrowLeft, CheckCircle, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function Roadmap({ user }) {
  const { companyId } = useParams();
  const [roadmap, setRoadmap] = useState(null);
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    fetchRoadmap();
    fetchCompany();
  }, [companyId]);

  const fetchCompany = async () => {
    const token = localStorage.getItem("token");
    try {
      const response = await fetch(`${API}/companies/${companyId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.ok) {
        const data = await response.json();
        setCompany(data);
      }
    } catch (error) {
      console.error("Failed to fetch company");
    }
  };

  const fetchRoadmap = async () => {
    const token = localStorage.getItem("token");
    try {
      const response = await fetch(`${API}/roadmaps/my`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        const existing = data.find((r) => r.company_id === companyId);
        setRoadmap(existing || null);
      }
    } catch (error) {
      console.error("Failed to fetch roadmap");
    } finally {
      setLoading(false);
    }
  };

  const generateRoadmap = async () => {
    setGenerating(true);
    const token = localStorage.getItem("token");
    try {
      const response = await fetch(`${API}/roadmaps/generate?company_id=${companyId}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        setRoadmap(data);
        toast.success("Roadmap generated successfully!");
      } else {
        toast.error("Failed to generate roadmap");
      }
    } catch (error) {
      toast.error("An error occurred");
    } finally {
      setGenerating(false);
    }
  };

  const toggleWeekCompletion = async (weekNumber, completed) => {
    const token = localStorage.getItem("token");
    try {
      const response = await fetch(
        `${API}/roadmaps/${roadmap.id}/progress?week_number=${weekNumber}&completed=${completed}`,
        {
          method: "PUT",
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (response.ok) {
        fetchRoadmap();
      }
    } catch (error) {
      toast.error("Failed to update progress");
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
              <Link to="/analytics" className="hover:text-[#00F0FF] transition-colors">Analytics</Link>
              <Link to="/profile" className="hover:text-[#00F0FF] transition-colors">Profile</Link>
              <Button onClick={() => { localStorage.removeItem("token"); window.location.href = "/"; }} variant="ghost" size="sm" className="text-white hover:bg-white/10">
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <Link to={`/companies/${companyId}`}>
          <Button variant="ghost" className="mb-6 text-white hover:bg-white/10">
            <ArrowLeft className="mr-2 w-4 h-4" /> Back to Company
          </Button>
        </Link>

        <div className="mb-8">
          <h1 className="text-4xl font-bold font-heading mb-2">
            Preparation Roadmap {company && `for ${company.name}`}
          </h1>
          <p className="text-gray-400 text-lg">Your personalized 6-week preparation plan</p>
        </div>

        {!roadmap ? (
          <div className="glass-card p-12 text-center">
            <h2 className="text-2xl font-semibold mb-4">No Roadmap Generated Yet</h2>
            <p className="text-gray-400 mb-8">Generate a personalized preparation roadmap for {company?.name}</p>
            <Button
              onClick={generateRoadmap}
              disabled={generating}
              className="rounded-full bg-gradient-to-r from-[#00F0FF] to-[#FF0080] text-black font-semibold text-lg px-8"
              data-testid="generate-roadmap-btn"
            >
              {generating ? "Generating..." : "Generate Roadmap"}
            </Button>
          </div>
        ) : (
          <div className="space-y-6">
            {roadmap.weeks.map((week) => (
              <div key={week.week_number} className="glass-card p-6" data-testid={`week-${week.week_number}`}>
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center space-x-3">
                    {week.completed ? (
                      <CheckCircle className="w-6 h-6 text-green-400" />
                    ) : (
                      <Circle className="w-6 h-6 text-gray-400" />
                    )}
                    <h3 className="text-2xl font-bold">Week {week.week_number}</h3>
                  </div>
                  <Checkbox
                    checked={week.completed}
                    onCheckedChange={(checked) => toggleWeekCompletion(week.week_number, checked)}
                    className="border-white/20"
                    data-testid={`week-${week.week_number}-checkbox`}
                  />
                </div>

                <div className="space-y-4">
                  <div>
                    <h4 className="font-semibold text-[#00F0FF] mb-2">Skills to Learn</h4>
                    <div className="flex flex-wrap gap-2">
                      {week.skills.map((skill, idx) => (
                        <span key={idx} className="px-3 py-1 rounded-full bg-[#00F0FF]/20 text-[#00F0FF] text-sm">
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h4 className="font-semibold text-[#FF0080] mb-2">Resources</h4>
                    <ul className="list-disc list-inside space-y-1 text-gray-300">
                      {week.resources.map((resource, idx) => (
                        <li key={idx}>{resource}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h4 className="font-semibold text-[#7000FF] mb-2">Tasks</h4>
                    <ul className="list-disc list-inside space-y-1 text-gray-300">
                      {week.tasks.map((task, idx) => (
                        <li key={idx}>{task}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}