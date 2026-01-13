import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Target, LogOut, Search, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function Companies({ user }) {
  const [companies, setCompanies] = useState([]);
  const [filteredCompanies, setFilteredCompanies] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchCompanies();
  }, []);

  useEffect(() => {
    if (search) {
      const filtered = companies.filter((c) =>
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.roles.some((r) => r.toLowerCase().includes(search.toLowerCase()))
      );
      setFilteredCompanies(filtered);
    } else {
      setFilteredCompanies(companies);
    }
  }, [search, companies]);

  const fetchCompanies = async () => {
    const token = localStorage.getItem("token");
    try {
      const response = await fetch(`${API}/companies`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        setCompanies(data);
        setFilteredCompanies(data);
      }
    } catch (error) {
      toast.error("Failed to load companies");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    window.location.href = "/";
  };

  return (
    <div className="min-h-screen bg-[#030014] text-white">
      {/* Navbar */}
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
              <Button onClick={handleLogout} variant="ghost" size="sm" className="text-white hover:bg-white/10">
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-8">
          <h1 className="text-4xl font-bold font-heading mb-4">Explore Companies</h1>
          <p className="text-gray-400 text-lg mb-6">Analyze company DNA and find your perfect match</p>
          
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            <Input
              type="text"
              placeholder="Search companies or roles..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 bg-white/5 border-white/10 text-white placeholder:text-gray-500"
              data-testid="company-search-input"
            />
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12">Loading...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCompanies.map((company) => (
              <div
                key={company.id}
                className="glass-card p-6 hover:-translate-y-1 transition-transform cursor-pointer"
                onClick={() => navigate(`/companies/${company.id}`)}
                data-testid={`company-card-${company.id}`}
              >
                <div className="flex items-center space-x-3 mb-4">
                  <div className="w-16 h-16 rounded-lg bg-white flex items-center justify-center">
                    <img src={company.logo} alt={company.name} className="w-14 h-14 object-contain" />
                  </div>
                  <div>
                    <h3 className="font-bold text-xl">{company.name}</h3>
                    <p className="text-sm text-gray-400">{company.roles.join(", ")}</p>
                  </div>
                </div>
                
                <p className="text-gray-300 text-sm mb-4">{company.description}</p>
                
                <div className="space-y-2 mb-4">
                  <h4 className="text-sm font-semibold text-gray-400">Top DNA Factors:</h4>
                  {Object.entries(company.dna)
                    .sort(([, a], [, b]) => b - a)
                    .slice(0, 3)
                    .map(([key, value]) => (
                      <div key={key} className="flex justify-between items-center">
                        <span className="text-sm">{key}</span>
                        <span className="text-[#00F0FF] font-semibold">{value}%</span>
                      </div>
                    ))}
                </div>
                
                <div className="pt-4 border-t border-white/10">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-400">Readiness Threshold</span>
                    <span className="text-lg font-bold gradient-text">{company.readiness_threshold}%</span>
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