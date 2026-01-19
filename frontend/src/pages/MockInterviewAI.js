import { useEffect, useState, useRef, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { 
  Target, LogOut, Video, Mic, Play, Pause, CheckCircle2, 
  AlertCircle, ArrowRight, RotateCcw, Loader2, Brain, 
  TrendingUp, Award, ChevronRight, Timer, Volume2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Gap type display configuration
const GAP_CONFIG = {
  confidence_gap: {
    color: "from-amber-500 to-orange-500",
    bgColor: "bg-amber-500/10",
    textColor: "text-amber-400",
    icon: Brain,
    label: "Confidence Gap",
    description: "Strong knowledge, needs presentation practice"
  },
  capability_risk: {
    color: "from-red-500 to-pink-500",
    bgColor: "bg-red-500/10",
    textColor: "text-red-400",
    icon: AlertCircle,
    label: "Capability Risk",
    description: "Good presentation, needs technical strengthening"
  },
  job_ready: {
    color: "from-emerald-500 to-teal-500",
    bgColor: "bg-emerald-500/10",
    textColor: "text-emerald-400",
    icon: Award,
    label: "Job Ready",
    description: "Excellent in both knowledge and presentation"
  },
  needs_training: {
    color: "from-violet-500 to-purple-500",
    bgColor: "bg-violet-500/10",
    textColor: "text-violet-400",
    icon: TrendingUp,
    label: "Needs Training",
    description: "Focus on systematic improvement in both areas"
  }
};

export default function MockInterviewAI({ user }) {
  const navigate = useNavigate();
  const [step, setStep] = useState("setup"); // setup, recording, analyzing, results
  const [roles, setRoles] = useState([]);
  const [selectedRole, setSelectedRole] = useState("");
  const [targetCompany, setTargetCompany] = useState("");
  const [session, setSession] = useState(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [mediaRecorder, setMediaRecorder] = useState(null);
  const [recordedChunks, setRecordedChunks] = useState([]);
  const [responseLatency, setResponseLatency] = useState(0);
  const [questionStartTime, setQuestionStartTime] = useState(null);
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [results, setResults] = useState(null);
  const [uploadProgress, setUploadProgress] = useState({});
  const [history, setHistory] = useState([]);
  
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => {
    fetchRoles();
    fetchHistory();
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  const fetchRoles = async () => {
    const token = localStorage.getItem("token");
    try {
      const res = await fetch(`${API}/mock-interview/roles`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setRoles(data.roles);
      }
    } catch (error) {
      console.error("Error fetching roles:", error);
    }
  };

  const fetchHistory = async () => {
    const token = localStorage.getItem("token");
    try {
      const res = await fetch(`${API}/mock-interview/history/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setHistory(data.interviews || []);
      }
    } catch (error) {
      console.error("Error fetching history:", error);
    }
  };

  const startInterview = async () => {
    if (!selectedRole) {
      toast.error("Please select a target role");
      return;
    }

    setLoading(true);
    const token = localStorage.getItem("token");
    
    try {
      const formData = new FormData();
      formData.append("target_role", selectedRole);
      if (targetCompany) {
        formData.append("target_company", targetCompany);
      }

      const res = await fetch(`${API}/mock-interview/start`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });

      if (res.ok) {
        const data = await res.json();
        setSession(data);
        setCurrentQuestionIndex(0);
        setStep("recording");
        toast.success("Interview started! Good luck!");
        
        // Initialize camera
        await initializeCamera();
      } else {
        const error = await res.json();
        toast.error(error.detail || "Failed to start interview");
      }
    } catch (error) {
      toast.error("Failed to start interview");
    } finally {
      setLoading(false);
    }
  };

  const initializeCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 },
        audio: true
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setQuestionStartTime(Date.now());
    } catch (error) {
      toast.error("Please allow camera and microphone access");
    }
  };

  const startRecording = () => {
    if (!streamRef.current) {
      toast.error("Camera not initialized");
      return;
    }

    // Calculate response latency (time from question shown to start recording)
    const latency = questionStartTime ? Date.now() - questionStartTime : 0;
    setResponseLatency(latency);

    const recorder = new MediaRecorder(streamRef.current, {
      mimeType: 'video/webm;codecs=vp8,opus'
    });
    
    const chunks = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) {
        chunks.push(e.data);
      }
    };

    recorder.onstop = () => {
      setRecordedChunks(chunks);
    };

    recorder.start(1000); // Collect data every second
    setMediaRecorder(recorder);
    setIsRecording(true);
    setRecordingTime(0);

    // Start timer
    timerRef.current = setInterval(() => {
      setRecordingTime(prev => prev + 1);
    }, 1000);
  };

  const stopRecording = () => {
    if (mediaRecorder && mediaRecorder.state === "recording") {
      mediaRecorder.stop();
    }
    setIsRecording(false);
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
  };

  const uploadResponse = async () => {
    if (recordedChunks.length === 0) {
      toast.error("No recording to upload");
      return;
    }

    const currentQuestion = session.questions[currentQuestionIndex];
    setUploadProgress(prev => ({ ...prev, [currentQuestion.id]: "uploading" }));

    const blob = new Blob(recordedChunks, { type: 'video/webm' });
    const formData = new FormData();
    formData.append("video", blob, `response_${currentQuestion.id}.webm`);
    formData.append("question_id", currentQuestion.id);
    formData.append("response_latency_ms", responseLatency.toString());

    const token = localStorage.getItem("token");
    
    try {
      const res = await fetch(`${API}/mock-interview/${session.session_id}/upload-response`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });

      if (res.ok) {
        const data = await res.json();
        setUploadProgress(prev => ({ ...prev, [currentQuestion.id]: "done" }));
        toast.success(`Response ${currentQuestionIndex + 1} uploaded!`);
        
        // Move to next question or analyze
        if (currentQuestionIndex < session.questions.length - 1) {
          setCurrentQuestionIndex(prev => prev + 1);
          setRecordedChunks([]);
          setRecordingTime(0);
          setQuestionStartTime(Date.now());
        } else {
          // All questions answered, analyze
          analyzeInterview();
        }
      } else {
        setUploadProgress(prev => ({ ...prev, [currentQuestion.id]: "error" }));
        toast.error("Failed to upload response");
      }
    } catch (error) {
      setUploadProgress(prev => ({ ...prev, [currentQuestion.id]: "error" }));
      toast.error("Failed to upload response");
    }
  };

  const retakeRecording = () => {
    setRecordedChunks([]);
    setRecordingTime(0);
    setQuestionStartTime(Date.now());
  };

  const analyzeInterview = async () => {
    setStep("analyzing");
    setAnalyzing(true);
    
    const token = localStorage.getItem("token");
    
    try {
      const res = await fetch(`${API}/mock-interview/${session.session_id}/analyze`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.ok) {
        const data = await res.json();
        setResults(data);
        setStep("results");
        toast.success("Analysis complete!");
      } else {
        const error = await res.json();
        toast.error(error.detail || "Analysis failed");
        setStep("recording");
      }
    } catch (error) {
      toast.error("Analysis failed");
      setStep("recording");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    window.location.href = "/";
  };

  const resetInterview = () => {
    setStep("setup");
    setSession(null);
    setCurrentQuestionIndex(0);
    setRecordedChunks([]);
    setResults(null);
    setUploadProgress({});
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
    }
    fetchHistory();
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const renderSetup = () => (
    <div className="max-w-4xl mx-auto">
      <div className="text-center mb-12">
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-r from-[#00F0FF] to-[#7000FF] mb-6">
          <Brain className="w-10 h-10 text-white" />
        </div>
        <h1 className="text-4xl font-bold font-heading mb-4">AI Mock Interview</h1>
        <p className="text-gray-400 text-lg max-w-2xl mx-auto">
          Discover your Confidence vs Capability Gap through an AI-evaluated video interview. 
          Get actionable insights to improve your interview performance.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Setup Form */}
        <div className="glass-card p-8">
          <h2 className="text-xl font-semibold mb-6">Start New Interview</h2>
          
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Target Role *
              </label>
              <select
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-[#00F0FF]"
                data-testid="role-select"
              >
                <option value="">Select a role</option>
                {roles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.name}
                  </option>
                ))}
              </select>
              {selectedRole && roles.find(r => r.id === selectedRole) && (
                <p className="text-sm text-gray-500 mt-2">
                  {roles.find(r => r.id === selectedRole).description}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Target Company (Optional)
              </label>
              <input
                type="text"
                value={targetCompany}
                onChange={(e) => setTargetCompany(e.target.value)}
                placeholder="e.g., Google, Amazon"
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#00F0FF]"
                data-testid="company-input"
              />
            </div>

            <Button
              onClick={startInterview}
              disabled={loading || !selectedRole}
              className="w-full bg-gradient-to-r from-[#00F0FF] to-[#7000FF] hover:opacity-90 py-6 text-lg"
              data-testid="start-interview-btn"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Starting...
                </>
              ) : (
                <>
                  <Video className="w-5 h-5 mr-2" />
                  Start AI Mock Interview
                </>
              )}
            </Button>
          </div>

          <div className="mt-6 p-4 bg-white/5 rounded-lg">
            <h3 className="font-medium mb-2 flex items-center">
              <AlertCircle className="w-4 h-4 mr-2 text-[#00F0FF]" />
              What to expect
            </h3>
            <ul className="text-sm text-gray-400 space-y-1">
              <li>• 5 role-specific interview questions</li>
              <li>• Video recording of your responses</li>
              <li>• AI analysis of capability & confidence</li>
              <li>• Personalized improvement recommendations</li>
            </ul>
          </div>
        </div>

        {/* Previous Interviews */}
        <div className="glass-card p-8">
          <h2 className="text-xl font-semibold mb-6">Previous Interviews</h2>
          
          {history.length === 0 ? (
            <div className="text-center py-12 text-gray-400">
              <Video className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No previous interviews yet</p>
              <p className="text-sm">Start your first AI mock interview!</p>
            </div>
          ) : (
            <div className="space-y-4 max-h-96 overflow-y-auto">
              {history.map((interview) => {
                const gapConfig = GAP_CONFIG[interview.gap_type] || GAP_CONFIG.needs_training;
                const GapIcon = gapConfig.icon;
                
                return (
                  <div
                    key={interview.id}
                    className="p-4 bg-white/5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                    onClick={() => navigate(`/mock-interview/${interview.id}`)}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-medium">{interview.target_role}</span>
                      <span className={`text-xs px-2 py-1 rounded ${gapConfig.bgColor} ${gapConfig.textColor}`}>
                        {interview.status === "completed" ? gapConfig.label : interview.status}
                      </span>
                    </div>
                    {interview.status === "completed" && (
                      <div className="flex items-center space-x-4 text-sm">
                        <span className="text-gray-400">
                          Cap: <span className="text-white">{interview.capability_score}%</span>
                        </span>
                        <span className="text-gray-400">
                          Perf: <span className="text-white">{interview.performance_score}%</span>
                        </span>
                      </div>
                    )}
                    <p className="text-xs text-gray-500 mt-2">
                      {new Date(interview.created_at).toLocaleDateString()}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const renderRecording = () => {
    const currentQuestion = session?.questions[currentQuestionIndex];
    const hasRecording = recordedChunks.length > 0;
    
    return (
      <div className="max-w-5xl mx-auto">
        {/* Progress Bar */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-400">
              Question {currentQuestionIndex + 1} of {session?.questions.length}
            </span>
            <span className="text-sm text-gray-400">
              {session?.target_role} {session?.target_company && `• ${session.target_company}`}
            </span>
          </div>
          <Progress 
            value={((currentQuestionIndex + 1) / session?.questions.length) * 100} 
            className="h-2"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Question Card */}
          <div className="glass-card p-8">
            <div className="flex items-center space-x-2 mb-4">
              <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                currentQuestion?.category === "technical" ? "bg-blue-500/20 text-blue-400" :
                currentQuestion?.category === "behavioral" ? "bg-green-500/20 text-green-400" :
                "bg-purple-500/20 text-purple-400"
              }`}>
                {currentQuestion?.category}
              </span>
              <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                currentQuestion?.difficulty === "easy" ? "bg-emerald-500/20 text-emerald-400" :
                currentQuestion?.difficulty === "medium" ? "bg-amber-500/20 text-amber-400" :
                "bg-red-500/20 text-red-400"
              }`}>
                {currentQuestion?.difficulty}
              </span>
            </div>
            
            <h2 className="text-2xl font-semibold mb-6" data-testid="interview-question">
              {currentQuestion?.question}
            </h2>

            <div className="p-4 bg-white/5 rounded-lg mb-6">
              <h3 className="text-sm font-medium text-gray-300 mb-2">Tips:</h3>
              <ul className="text-sm text-gray-400 space-y-1">
                <li>• Take a moment to structure your thoughts</li>
                <li>• Use specific examples when possible</li>
                <li>• Speak clearly and at a moderate pace</li>
                <li>• Aim for 1-2 minutes per response</li>
              </ul>
            </div>

            {/* Question Progress Indicators */}
            <div className="flex items-center space-x-2">
              {session?.questions.map((q, idx) => (
                <div
                  key={q.id}
                  className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium transition-all ${
                    uploadProgress[q.id] === "done" 
                      ? "bg-emerald-500 text-white" 
                      : idx === currentQuestionIndex 
                        ? "bg-[#00F0FF] text-black" 
                        : "bg-white/10 text-gray-400"
                  }`}
                >
                  {uploadProgress[q.id] === "done" ? (
                    <CheckCircle2 className="w-5 h-5" />
                  ) : (
                    idx + 1
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Video Recording */}
          <div className="glass-card p-8">
            <div className="relative aspect-video bg-black rounded-lg overflow-hidden mb-6">
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover"
              />
              
              {isRecording && (
                <div className="absolute top-4 left-4 flex items-center space-x-2">
                  <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse" />
                  <span className="text-white text-sm font-medium bg-black/50 px-2 py-1 rounded">
                    REC {formatTime(recordingTime)}
                  </span>
                </div>
              )}

              {hasRecording && !isRecording && (
                <div className="absolute inset-0 bg-black/70 flex items-center justify-center">
                  <div className="text-center">
                    <CheckCircle2 className="w-16 h-16 text-emerald-400 mx-auto mb-4" />
                    <p className="text-white font-medium">Recording Complete</p>
                    <p className="text-gray-400 text-sm">{formatTime(recordingTime)} recorded</p>
                  </div>
                </div>
              )}
            </div>

            {/* Recording Controls */}
            <div className="flex items-center justify-center space-x-4">
              {!isRecording && !hasRecording && (
                <Button
                  onClick={startRecording}
                  className="bg-red-500 hover:bg-red-600 px-8 py-6"
                  data-testid="start-recording-btn"
                >
                  <Video className="w-5 h-5 mr-2" />
                  Start Recording
                </Button>
              )}

              {isRecording && (
                <Button
                  onClick={stopRecording}
                  className="bg-white text-black hover:bg-gray-200 px-8 py-6"
                  data-testid="stop-recording-btn"
                >
                  <Pause className="w-5 h-5 mr-2" />
                  Stop Recording
                </Button>
              )}

              {hasRecording && !isRecording && (
                <>
                  <Button
                    onClick={retakeRecording}
                    variant="outline"
                    className="border-white/20 hover:bg-white/10 px-6 py-6"
                    data-testid="retake-btn"
                  >
                    <RotateCcw className="w-5 h-5 mr-2" />
                    Retake
                  </Button>
                  <Button
                    onClick={uploadResponse}
                    className="bg-gradient-to-r from-[#00F0FF] to-[#7000FF] px-8 py-6"
                    data-testid="submit-response-btn"
                  >
                    {currentQuestionIndex < session.questions.length - 1 ? (
                      <>
                        Next Question
                        <ArrowRight className="w-5 h-5 ml-2" />
                      </>
                    ) : (
                      <>
                        Submit & Analyze
                        <Brain className="w-5 h-5 ml-2" />
                      </>
                    )}
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderAnalyzing = () => (
    <div className="max-w-2xl mx-auto text-center py-24">
      <div className="relative w-32 h-32 mx-auto mb-8">
        <div className="absolute inset-0 rounded-full bg-gradient-to-r from-[#00F0FF] to-[#7000FF] animate-pulse" />
        <div className="absolute inset-2 rounded-full bg-[#030014] flex items-center justify-center">
          <Brain className="w-12 h-12 text-[#00F0FF] animate-pulse" />
        </div>
      </div>
      
      <h2 className="text-3xl font-bold mb-4">Analyzing Your Interview</h2>
      <p className="text-gray-400 mb-8">
        Our AI is evaluating your responses for both capability and confidence...
      </p>
      
      <div className="space-y-4 text-left max-w-md mx-auto">
        <div className="flex items-center space-x-3">
          <Loader2 className="w-5 h-5 text-[#00F0FF] animate-spin" />
          <span className="text-gray-300">Transcribing audio responses...</span>
        </div>
        <div className="flex items-center space-x-3">
          <Loader2 className="w-5 h-5 text-[#00F0FF] animate-spin" />
          <span className="text-gray-300">Analyzing technical accuracy...</span>
        </div>
        <div className="flex items-center space-x-3">
          <Loader2 className="w-5 h-5 text-[#00F0FF] animate-spin" />
          <span className="text-gray-300">Evaluating presentation confidence...</span>
        </div>
        <div className="flex items-center space-x-3">
          <Loader2 className="w-5 h-5 text-[#00F0FF] animate-spin" />
          <span className="text-gray-300">Generating personalized feedback...</span>
        </div>
      </div>
    </div>
  );

  const renderResults = () => {
    if (!results) return null;
    
    const gapConfig = GAP_CONFIG[results.gap_type] || GAP_CONFIG.needs_training;
    const GapIcon = gapConfig.icon;

    return (
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <div className={`inline-flex items-center justify-center w-20 h-20 rounded-full bg-gradient-to-r ${gapConfig.color} mb-6`}>
            <GapIcon className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-4xl font-bold font-heading mb-4" data-testid="gap-classification">
            {gapConfig.label}
          </h1>
          <p className="text-gray-400 text-lg max-w-2xl mx-auto">
            {results.gap_explanation}
          </p>
        </div>

        {/* Score Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
          {/* Capability Score */}
          <div className="glass-card p-8" data-testid="capability-score-card">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold">Capability Score</h2>
              <span className="text-sm text-gray-400">What you know</span>
            </div>
            
            <div className="flex items-center justify-center mb-6">
              <div className="relative w-40 h-40">
                <svg className="transform -rotate-90 w-40 h-40">
                  <circle
                    cx="80" cy="80" r="70"
                    stroke="rgba(255,255,255,0.1)"
                    strokeWidth="12"
                    fill="none"
                  />
                  <circle
                    cx="80" cy="80" r="70"
                    stroke="#00F0FF"
                    strokeWidth="12"
                    fill="none"
                    strokeDasharray={`${2 * Math.PI * 70}`}
                    strokeDashoffset={`${2 * Math.PI * 70 * (1 - results.capability_score / 100)}`}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-4xl font-bold text-[#00F0FF]">{results.capability_score}</span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-400">Technical Correctness</span>
                  <span>{results.capability_analysis?.technical_correctness || 0}%</span>
                </div>
                <Progress value={results.capability_analysis?.technical_correctness || 0} className="h-2" />
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-400">Concept Clarity</span>
                  <span>{results.capability_analysis?.concept_clarity || 0}%</span>
                </div>
                <Progress value={results.capability_analysis?.concept_clarity || 0} className="h-2" />
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-400">Depth of Explanation</span>
                  <span>{results.capability_analysis?.depth_of_explanation || 0}%</span>
                </div>
                <Progress value={results.capability_analysis?.depth_of_explanation || 0} className="h-2" />
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-400">Domain Terminology</span>
                  <span>{results.capability_analysis?.domain_terminology || 0}%</span>
                </div>
                <Progress value={results.capability_analysis?.domain_terminology || 0} className="h-2" />
              </div>
            </div>
          </div>

          {/* Performance Score */}
          <div className="glass-card p-8" data-testid="performance-score-card">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold">Performance Score</h2>
              <span className="text-sm text-gray-400">How you present</span>
            </div>
            
            <div className="flex items-center justify-center mb-6">
              <div className="relative w-40 h-40">
                <svg className="transform -rotate-90 w-40 h-40">
                  <circle
                    cx="80" cy="80" r="70"
                    stroke="rgba(255,255,255,0.1)"
                    strokeWidth="12"
                    fill="none"
                  />
                  <circle
                    cx="80" cy="80" r="70"
                    stroke="#FF0080"
                    strokeWidth="12"
                    fill="none"
                    strokeDasharray={`${2 * Math.PI * 70}`}
                    strokeDashoffset={`${2 * Math.PI * 70 * (1 - results.performance_score / 100)}`}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-4xl font-bold text-[#FF0080]">{results.performance_score}</span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-400">Response Latency</span>
                  <span>{results.performance_analysis?.response_latency_score || 0}%</span>
                </div>
                <Progress value={results.performance_analysis?.response_latency_score || 0} className="h-2" />
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-400">Speech Fluency</span>
                  <span>{results.performance_analysis?.speech_fluency_score || 0}%</span>
                </div>
                <Progress value={results.performance_analysis?.speech_fluency_score || 0} className="h-2" />
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-400">Hesitation Control</span>
                  <span>{results.performance_analysis?.hesitation_score || 0}%</span>
                </div>
                <Progress value={results.performance_analysis?.hesitation_score || 0} className="h-2" />
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-400">Answer Structure</span>
                  <span>{results.performance_analysis?.answer_structure_score || 0}%</span>
                </div>
                <Progress value={results.performance_analysis?.answer_structure_score || 0} className="h-2" />
              </div>
            </div>
          </div>
        </div>

        {/* AI Feedback */}
        <div className="glass-card p-8 mb-8" data-testid="ai-feedback-card">
          <h2 className="text-xl font-semibold mb-4 flex items-center">
            <Brain className="w-5 h-5 mr-2 text-[#00F0FF]" />
            AI Feedback
          </h2>
          <p className="text-gray-300 text-lg leading-relaxed">
            {results.overall_feedback}
          </p>
        </div>

        {/* Recommendations */}
        <div className="glass-card p-8 mb-8" data-testid="recommendations-card">
          <h2 className="text-xl font-semibold mb-6">Recommended Actions</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {results.recommendations?.map((rec, idx) => (
              <div
                key={idx}
                className="flex items-start space-x-3 p-4 bg-white/5 rounded-lg"
              >
                <div className={`w-8 h-8 rounded-full bg-gradient-to-r ${gapConfig.color} flex items-center justify-center flex-shrink-0`}>
                  <span className="text-sm font-bold text-white">{idx + 1}</span>
                </div>
                <p className="text-gray-300">{rec}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-center space-x-4">
          <Button
            onClick={resetInterview}
            variant="outline"
            className="border-white/20 hover:bg-white/10 px-8 py-6"
            data-testid="new-interview-btn"
          >
            <RotateCcw className="w-5 h-5 mr-2" />
            Start New Interview
          </Button>
          <Button
            onClick={() => navigate("/dashboard")}
            className="bg-gradient-to-r from-[#00F0FF] to-[#7000FF] px-8 py-6"
            data-testid="back-to-dashboard-btn"
          >
            Back to Dashboard
            <ChevronRight className="w-5 h-5 ml-2" />
          </Button>
        </div>
      </div>
    );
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
              <Link to="/dashboard" className="hover:text-[#00F0FF] transition-colors">
                Dashboard
              </Link>
              <Link to="/companies" className="hover:text-[#00F0FF] transition-colors">
                Companies
              </Link>
              <Link to="/applications" className="hover:text-[#00F0FF] transition-colors">
                Applications
              </Link>
              <Button
                onClick={handleLogout}
                variant="ghost"
                size="sm"
                className="text-white hover:bg-white/10"
              >
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {step === "setup" && renderSetup()}
        {step === "recording" && renderRecording()}
        {step === "analyzing" && renderAnalyzing()}
        {step === "results" && renderResults()}
      </div>
    </div>
  );
}
