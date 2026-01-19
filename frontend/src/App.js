import { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import Landing from "@/pages/Landing";
import Login from "@/pages/Login";
import Signup from "@/pages/Signup";
import Dashboard from "@/pages/Dashboard";
import Companies from "@/pages/Companies";
import CompanyDetail from "@/pages/CompanyDetail";
import Roadmap from "@/pages/Roadmap";
import Applications from "@/pages/Applications";
import MockInterview from "@/pages/MockInterview";
import MockInterviewAI from "@/pages/MockInterviewAI";
import Analytics from "@/pages/Analytics";
import Profile from "@/pages/Profile";
import TPODashboard from "@/pages/TPODashboard";
import CompanyDashboard from "@/pages/CompanyDashboard";
import AlumniDashboard from "@/pages/AlumniDashboard";
import "@/App.css";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      fetch(`${API}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((res) => res.json())
        .then((data) => {
          setUser(data);
          setLoading(false);
        })
        .catch(() => {
          localStorage.removeItem("token");
          setLoading(false);
        });
    } else {
      setLoading(false);
    }
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen dark bg-[#030014] flex items-center justify-center">
        <div className="text-2xl text-white">Loading...</div>
      </div>
    );
  }

  // Role-based routing helper
  const getRoleBasedDashboard = () => {
    if (!user) return <Navigate to="/login" />;
    
    switch (user.role) {
      case "tpo":
        return <TPODashboard user={user} />;
      case "company":
        return <CompanyDashboard user={user} />;
      case "alumni":
        return <AlumniDashboard user={user} />;
      case "student":
      default:
        return <Dashboard user={user} />;
    }
  };

  return (
    <div className="App dark">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={user ? <Navigate to="/dashboard" /> : <Landing />} />
          <Route path="/login" element={user ? <Navigate to="/dashboard" /> : <Login setUser={setUser} />} />
          <Route path="/signup" element={user ? <Navigate to="/dashboard" /> : <Signup setUser={setUser} />} />
          
          {/* Role-based dashboards */}
          <Route path="/dashboard" element={getRoleBasedDashboard()} />
          <Route path="/tpo/dashboard" element={user?.role === "tpo" ? <TPODashboard user={user} /> : <Navigate to="/dashboard" />} />
          <Route path="/company/dashboard" element={user?.role === "company" ? <CompanyDashboard user={user} /> : <Navigate to="/dashboard" />} />
          <Route path="/alumni/dashboard" element={user?.role === "alumni" ? <AlumniDashboard user={user} /> : <Navigate to="/dashboard" />} />
          
          {/* Student routes */}
          <Route path="/companies" element={user ? <Companies user={user} /> : <Navigate to="/login" />} />
          <Route path="/companies/:id" element={user ? <CompanyDetail user={user} /> : <Navigate to="/login" />} />
          <Route path="/roadmap/:companyId" element={user ? <Roadmap user={user} /> : <Navigate to="/login" />} />
          <Route path="/applications" element={user ? <Applications user={user} /> : <Navigate to="/login" />} />
          <Route path="/interview/:companyId" element={user ? <MockInterview user={user} /> : <Navigate to="/login" />} />
          <Route path="/mock-interview-ai" element={user?.role === "student" ? <MockInterviewAI user={user} /> : <Navigate to="/dashboard" />} />
          <Route path="/analytics" element={user ? <Analytics user={user} /> : <Navigate to="/login" />} />
          <Route path="/profile" element={user ? <Profile user={user} setUser={setUser} /> : <Navigate to="/login" />} />
        </Routes>
      </BrowserRouter>
      <Toaster />
    </div>
  );
}

export default App;