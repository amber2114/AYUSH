import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Target, LogOut, Upload, User, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function Profile({ user, setUser }) {
  const [resume, setResume] = useState(null);
  const [uploading, setUploading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (user.resume_id) {
      fetchResume();
    }
  }, [user]);

  const fetchResume = async () => {
    const token = localStorage.getItem("token");
    try {
      const response = await fetch(`${API}/resume/my`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        setResume(data);
      }
    } catch (error) {
      console.error("Failed to fetch resume");
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.name.endsWith(".pdf")) {
      toast.error("Only PDF files are supported");
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    const token = localStorage.getItem("token");
    try {
      const response = await fetch(`${API}/resume/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (response.ok) {
        const data = await response.json();
        setResume(data);
        toast.success("Resume uploaded and analyzed!");
        
        // Refresh user data
        const userRes = await fetch(`${API}/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (userRes.ok) {
          const userData = await userRes.json();
          setUser(userData);
        }
      } else {
        const error = await response.json();
        toast.error(error.detail || "Upload failed");
      }
    } catch (error) {
      toast.error("An error occurred");
    } finally {
      setUploading(false);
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
              <Link to="/applications" className="hover:text-[#00F0FF] transition-colors">Applications</Link>
              <Link to="/analytics" className="hover:text-[#00F0FF] transition-colors">Analytics</Link>
              <Link to="/profile" className="text-[#00F0FF]">Profile</Link>
              <Button onClick={() => { localStorage.removeItem("token"); window.location.href = "/"; }} variant="ghost" size="sm" className="text-white hover:bg-white/10">
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <h1 className="text-4xl font-bold font-heading mb-8">My Profile</h1>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Profile Info */}
          <div className="glass-card p-8">
            <div className="flex flex-col items-center text-center">
              <div className="w-24 h-24 rounded-full bg-gradient-to-r from-[#00F0FF] to-[#FF0080] flex items-center justify-center mb-4">
                <User className="w-12 h-12 text-black" />
              </div>
              <h2 className="text-2xl font-bold mb-2">{user.name}</h2>
              <div className="flex items-center text-gray-400 mb-4">
                <Mail className="w-4 h-4 mr-2" />
                {user.email}
              </div>
              <span className="px-3 py-1 rounded-full bg-[#00F0FF]/20 text-[#00F0FF] text-sm font-medium">
                {user.role.toUpperCase()}
              </span>
            </div>

            <div className="mt-8 pt-8 border-t border-white/10">
              <h3 className="font-semibold mb-4">Your Skills</h3>
              <div className="flex flex-wrap gap-2">
                {user.skills?.length > 0 ? (
                  user.skills.map((skill) => (
                    <span key={skill} className="px-3 py-1 rounded-full bg-white/10 text-sm">
                      {skill}
                    </span>
                  ))
                ) : (
                  <p className="text-gray-400 text-sm">Upload resume to extract skills</p>
                )}
              </div>
            </div>
          </div>

          {/* Resume Section */}
          <div className="lg:col-span-2">
            <div className="glass-card p-8">
              <h2 className="text-2xl font-bold font-heading mb-6">Resume</h2>

              {resume ? (
                <div className="space-y-6">
                  <div className="p-6 bg-green-500/10 border border-green-500/30 rounded-lg">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="font-semibold text-lg">{resume.filename}</h3>
                        <p className="text-sm text-gray-400">
                          Uploaded {new Date(resume.uploaded_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="text-3xl font-bold gradient-text">{resume.ats_score}</div>
                        <div className="text-sm text-gray-400">ATS Score</div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-semibold mb-3">Extracted Skills ({resume.skills?.length || 0})</h3>
                    <div className="flex flex-wrap gap-2">
                      {resume.skills?.map((skill) => (
                        <span key={skill} className="px-3 py-1 rounded-full bg-[#00F0FF]/20 text-[#00F0FF] text-sm">
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-6 border-t border-white/10">
                    <Label htmlFor="resume-upload" className="cursor-pointer">
                      <div className="border-2 border-dashed border-white/20 rounded-lg p-8 text-center hover:border-[#00F0FF] transition-colors">
                        <Upload className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                        <p className="text-sm text-gray-400">Upload a new resume to replace</p>
                        <input
                          id="resume-upload"
                          type="file"
                          accept=".pdf"
                          className="hidden"
                          onChange={handleFileUpload}
                          disabled={uploading}
                          data-testid="resume-upload-input"
                        />
                      </div>
                    </Label>
                  </div>
                </div>
              ) : (
                <Label htmlFor="resume-upload" className="cursor-pointer">
                  <div className="border-2 border-dashed border-white/20 rounded-lg p-12 text-center hover:border-[#00F0FF] transition-colors">
                    <Upload className="w-16 h-16 mx-auto mb-4 text-gray-400" />
                    <h3 className="text-xl font-semibold mb-2">Upload Your Resume</h3>
                    <p className="text-gray-400 mb-4">
                      Upload your resume to get AI-powered analysis and skill extraction
                    </p>
                    <Button
                      type="button"
                      className="rounded-full bg-gradient-to-r from-[#00F0FF] to-[#FF0080] text-black font-semibold"
                      disabled={uploading}
                      data-testid="upload-resume-btn"
                    >
                      {uploading ? "Analyzing..." : "Choose File"}
                    </Button>
                    <input
                      id="resume-upload"
                      type="file"
                      accept=".pdf"
                      className="hidden"
                      onChange={handleFileUpload}
                      disabled={uploading}
                    />
                    <p className="text-xs text-gray-500 mt-4">PDF files only</p>
                  </div>
                </Label>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}