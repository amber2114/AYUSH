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

  return (
    <div className="App dark">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={user ? <Navigate to="/dashboard" /> : <Landing />} />
          <Route path="/login" element={user ? <Navigate to="/dashboard" /> : <Login setUser={setUser} />} />
          <Route path="/signup" element={user ? <Navigate to="/dashboard" /> : <Signup setUser={setUser} />} />
          <Route path="/dashboard" element={user ? <Dashboard user={user} /> : <Navigate to="/login" />} />
          <Route path="/companies" element={user ? <Companies user={user} /> : <Navigate to="/login" />} />
          <Route path="/companies/:id" element={user ? <CompanyDetail user={user} /> : <Navigate to="/login" />} />
          <Route path="/roadmap/:companyId" element={user ? <Roadmap user={user} /> : <Navigate to="/login" />} />
          <Route path="/applications" element={user ? <Applications user={user} /> : <Navigate to="/login" />} />
          <Route path="/interview/:companyId" element={user ? <MockInterview user={user} /> : <Navigate to="/login" />} />
          <Route path="/analytics" element={user ? <Analytics user={user} /> : <Navigate to="/login" />} />
          <Route path="/profile" element={user ? <Profile user={user} setUser={setUser} /> : <Navigate to="/login" />} />
        </Routes>
      </BrowserRouter>
      <Toaster />
    </div>
  );
}

export default App;