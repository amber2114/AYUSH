import { useEffect, useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { Target, LogOut, ArrowLeft, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export default function MockInterview({ user }) {
  const { companyId } = useParams();
  const [company, setCompany] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    fetchQuestions();
  }, [companyId]);

  const fetchQuestions = async () => {
    const token = localStorage.getItem("token");
    try {
      const response = await fetch(`${API}/interviews/${companyId}/questions`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        setQuestions(data.questions);
        setCompany(data.company);
      }
    } catch (error) {
      toast.error("Failed to load questions");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    const answersArray = questions.map((q) => ({
      question_id: q.id,
      question: q.question,
      answer: answers[q.id] || "",
    }));

    const unanswered = answersArray.filter((a) => !a.answer.trim());
    if (unanswered.length > 0) {
      toast.error(`Please answer all questions (${unanswered.length} remaining)`);
      return;
    }

    setSubmitting(true);
    const token = localStorage.getItem("token");
    try {
      const response = await fetch(`${API}/interviews/submit?company_id=${companyId}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(answersArray),
      });

      if (response.ok) {
        const data = await response.json();
        setResult(data);
        toast.success("Interview submitted!");
      } else {
        toast.error("Failed to submit interview");
      }
    } catch (error) {
      toast.error("An error occurred");
    } finally {
      setSubmitting(false);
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

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <Link to={`/companies/${companyId}`}>
          <Button variant="ghost" className="mb-6 text-white hover:bg-white/10">
            <ArrowLeft className="mr-2 w-4 h-4" /> Back to Company
          </Button>
        </Link>

        <div className="mb-8">
          <h1 className="text-4xl font-bold font-heading mb-2">
            Mock Interview {company && `for ${company.name}`}
          </h1>
          <p className="text-gray-400 text-lg">Practice common interview questions</p>
        </div>

        {result ? (
          <div className="glass-card p-8">
            <div className="text-center mb-8">
              <div className="w-32 h-32 mx-auto mb-6">
                <svg className="transform -rotate-90 w-32 h-32">
                  <circle cx="64" cy="64" r="60" stroke="rgba(255,255,255,0.1)" strokeWidth="8" fill="none" />
                  <circle
                    cx="64"
                    cy="64"
                    r="60"
                    stroke="url(#gradient)"
                    strokeWidth="8"
                    fill="none"
                    strokeDasharray={`${2 * Math.PI * 60}`}
                    strokeDashoffset={`${2 * Math.PI * 60 * (1 - result.score / 100)}`}
                    strokeLinecap="round"
                  />
                  <defs>
                    <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#00F0FF" />
                      <stop offset="100%" stopColor="#FF0080" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute inset-0 flex items-center justify-center flex-col" style={{ marginTop: "-128px" }}>
                  <span className="text-4xl font-bold gradient-text">{result.score.toFixed(0)}</span>
                  <span className="text-gray-400 text-sm">/ 100</span>
                </div>
              </div>
              <h2 className="text-2xl font-bold mb-4">Interview Complete!</h2>
              <p className="text-gray-300 mb-6">{result.feedback}</p>
            </div>

            <div className="flex gap-4 justify-center">
              <Button
                onClick={() => navigate(`/companies/${companyId}`)}
                variant="outline"
                className="rounded-full border-white/20 text-white hover:bg-white/10"
              >
                Back to Company
              </Button>
              <Button
                onClick={() => window.location.reload()}
                className="rounded-full bg-gradient-to-r from-[#00F0FF] to-[#FF0080] text-black font-semibold"
              >
                Try Again
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {questions.map((q, index) => (
              <div key={q.id} className="glass-card p-6" data-testid={`question-${index + 1}`}>
                <div className="flex items-start space-x-3 mb-4">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-r from-[#00F0FF] to-[#FF0080] flex items-center justify-center flex-shrink-0">
                    <span className="text-black font-bold">{index + 1}</span>
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold mb-3">{q.question}</h3>
                    <Textarea
                      placeholder="Type your answer here..."
                      rows={4}
                      value={answers[q.id] || ""}
                      onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                      className="bg-white/5 border-white/10 text-white placeholder:text-gray-500 resize-none"
                      data-testid={`answer-${index + 1}`}
                    />
                  </div>
                </div>
              </div>
            ))}

            <div className="flex justify-center pt-6">
              <Button
                onClick={handleSubmit}
                disabled={submitting}
                className="rounded-full bg-gradient-to-r from-[#00F0FF] to-[#FF0080] text-black font-semibold text-lg px-12 py-6"
                data-testid="submit-interview-btn"
              >
                {submitting ? "Submitting..." : "Submit Interview"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}