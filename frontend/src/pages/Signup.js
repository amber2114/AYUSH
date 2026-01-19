import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Target } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function Signup({ setUser }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("student");
  const [companyName, setCompanyName] = useState("");
  const [graduationYear, setGraduationYear] = useState("");
  const [currentCompany, setCurrentCompany] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSignup = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const payload = { 
        name, 
        email, 
        password, 
        role,
        ...(role === "company" && { company_name: companyName }),
        ...(role === "alumni" && { graduation_year: parseInt(graduationYear), current_company: currentCompany }),
        ...(role === "tpo" && { college: "Demo College" })
      };

      const response = await fetch(`${API}/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (response.ok) {
        localStorage.setItem("token", data.token);
        setUser(data.user);
        toast.success("Account created successfully!");
        
        // Navigate based on role
        if (role === "company") navigate("/company/dashboard");
        else if (role === "alumni") navigate("/alumni/dashboard");
        else if (role === "tpo") navigate("/tpo/dashboard");
        else navigate("/dashboard");
      } else {
        toast.error(data.detail || "Signup failed");
      }
    } catch (error) {
      toast.error("An error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#030014] flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="flex items-center justify-center space-x-2 mb-4">
            <Target className="w-10 h-10 text-[#00F0FF]" />
            <span className="text-3xl font-bold font-heading text-white">Selectra</span>
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">Create Account</h1>
          <p className="text-gray-400">Start your placement preparation journey</p>
        </div>

        <div className="glass-card p-8">
          <form onSubmit={handleSignup} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="role" className="text-white">I am a</Label>
              <select
                id="role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full rounded-lg border-white/10 bg-white/5 text-white p-2 focus:ring-2 focus:ring-[#00F0FF]/50"
                data-testid="signup-role-select"
              >
                <option value="student">Student</option>
                <option value="company">Company/Recruiter</option>
                <option value="alumni">Alumni</option>
                <option value="tpo">TPO (Training & Placement Officer)</option>
              </select>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="name" className="text-white">Full Name</Label>
              <Input
                id="name"
                type="text"
                placeholder="John Doe"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="bg-white/5 border-white/10 text-white placeholder:text-gray-500 focus:ring-2 focus:ring-[#00F0FF]/50"
                data-testid="signup-name-input"
              />
            </div>
            
            {role === "company" && (
              <div className="space-y-2">
                <Label htmlFor="companyName" className="text-white">Company Name</Label>
                <Input
                  id="companyName"
                  type="text"
                  placeholder="Tech Corp Inc."
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  required
                  className="bg-white/5 border-white/10 text-white placeholder:text-gray-500 focus:ring-2 focus:ring-[#00F0FF]/50"
                />
              </div>
            )}
            
            {role === "alumni" && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="graduationYear" className="text-white">Graduation Year</Label>
                  <Input
                    id="graduationYear"
                    type="number"
                    placeholder="2020"
                    value={graduationYear}
                    onChange={(e) => setGraduationYear(e.target.value)}
                    required
                    className="bg-white/5 border-white/10 text-white placeholder:text-gray-500 focus:ring-2 focus:ring-[#00F0FF]/50"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="currentCompany" className="text-white">Current Company</Label>
                  <Input
                    id="currentCompany"
                    type="text"
                    placeholder="Google"
                    value={currentCompany}
                    onChange={(e) => setCurrentCompany(e.target.value)}
                    required
                    className="bg-white/5 border-white/10 text-white placeholder:text-gray-500 focus:ring-2 focus:ring-[#00F0FF]/50"
                  />
                </div>
              </>
            )}
            
            <div className="space-y-2">
              <Label htmlFor="email" className="text-white">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="your.email@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="bg-white/5 border-white/10 text-white placeholder:text-gray-500 focus:ring-2 focus:ring-[#00F0FF]/50"
                data-testid="signup-email-input"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" className="text-white">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                className="bg-white/5 border-white/10 text-white placeholder:text-gray-500 focus:ring-2 focus:ring-[#00F0FF]/50"
                data-testid="signup-password-input"
              />
            </div>
            <Button
              type="submit"
              className="w-full rounded-full bg-gradient-to-r from-[#00F0FF] to-[#FF0080] text-black font-semibold hover:opacity-90 transition-opacity"
              disabled={loading}
              data-testid="signup-submit-btn"
            >
              {loading ? "Creating account..." : "Create Account"}
            </Button>
          </form>

          <p className="text-center text-gray-400 mt-6">
            Already have an account?{" "}
            <Link to="/login" className="text-[#00F0FF] hover:underline" data-testid="signup-login-link">
              Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}