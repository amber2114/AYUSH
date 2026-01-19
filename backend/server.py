from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File, status, Form, BackgroundTasks
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import FileResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import jwt
from passlib.context import CryptContext
import PyPDF2
import io
from emergentintegrations.llm.chat import LlmChat, UserMessage
from emergentintegrations.llm.openai import OpenAISpeechToText
import json
import re
import subprocess
import tempfile
import aiofiles

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Security
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()
JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALGORITHM = "HS256"
EMERGENT_LLM_KEY = os.environ['EMERGENT_LLM_KEY']

# Video uploads directory
UPLOADS_DIR = ROOT_DIR / "uploads" / "videos"
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# ============= Models =============
class UserSignup(BaseModel):
    email: EmailStr
    password: str
    name: str
    role: str = "student"  # student, company, alumni, tpo
    company_name: Optional[str] = None
    graduation_year: Optional[int] = None
    current_company: Optional[str] = None
    college: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    name: str
    role: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    resume_id: Optional[str] = None
    skills: List[str] = []
    readiness_score: float = 0.0
    company_name: Optional[str] = None
    graduation_year: Optional[int] = None
    current_company: Optional[str] = None
    college: Optional[str] = None

class PreDriveForm(BaseModel):
    role: str
    team: str
    must_have_skills: List[Dict[str, Any]]  # [{skill: str, priority: int}]
    nice_to_have_skills: List[str]
    interview_focus: Dict[str, float]
    expected_readiness: float
    cgpa_importance: float
    positions: int
    deadline: datetime

class PostDriveFeedback(BaseModel):
    drive_id: str
    satisfaction_score: float
    skill_match_accuracy: float
    conversion_rate: float
    candidate_quality: Dict[str, float]
    gaps_noticed: List[str]
    expectations_met: str
    suggestions: str
    platform_feedback: Dict[str, float]

class AlumniInsight(BaseModel):
    company: str
    role: str
    actual_skills_used: List[str]
    interview_difficulty: float
    resume_misses: str
    common_mistakes: List[str]
    tips: str
    recommend: bool

class ProfileValidation(BaseModel):
    student_id: str
    readiness_score: float
    resume_quality: float
    project_relevance: float
    skill_credibility: float
    feedback: str
    improvements: List[str]

class TrendReport(BaseModel):
    trending_skills: List[str]
    tech_stack_shifts: List[str]
    new_tools: List[str]
    role_evolution: str
    obsolete_skills: List[str]
    critical_skills: List[str]

# ============= Mock Interview AI Models =============
class InterviewQuestion(BaseModel):
    id: str
    question: str
    category: str  # technical, behavioral, situational
    difficulty: str  # easy, medium, hard
    expected_keywords: List[str] = []
    role_specific: bool = False

class MockInterviewResponse(BaseModel):
    question_id: str
    transcript: str = ""
    video_filename: str = ""
    response_latency_ms: int = 0
    audio_duration_ms: int = 0

class CapabilityAnalysis(BaseModel):
    score: float
    technical_correctness: float
    concept_clarity: float
    depth_of_explanation: float
    domain_terminology: float
    breakdown: Dict[str, Any]
    strengths: List[str]
    improvements: List[str]

class PerformanceAnalysis(BaseModel):
    score: float
    response_latency_score: float
    speech_fluency_score: float
    hesitation_score: float
    filler_word_score: float
    answer_structure_score: float
    breakdown: Dict[str, Any]
    observations: List[str]

class GapClassification(BaseModel):
    gap_type: str  # confidence_gap, capability_risk, job_ready, needs_training
    capability_score: float
    performance_score: float
    explanation: str
    recommendations: List[str]

class MockInterviewSession(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    target_role: str
    target_company: Optional[str] = None
    questions: List[Dict[str, Any]] = []
    responses: List[Dict[str, Any]] = []
    capability_analysis: Optional[Dict[str, Any]] = None
    performance_analysis: Optional[Dict[str, Any]] = None
    gap_classification: Optional[Dict[str, Any]] = None
    overall_feedback: Optional[str] = None
    status: str = "pending"  # pending, in_progress, analyzing, completed
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    completed_at: Optional[datetime] = None

# ============= Helper Functions =============
def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def create_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "user_id": user_id,
        "email": email,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(days=7)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user = await db.users.find_one({"id": payload["user_id"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return User(**user)
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except Exception as e:
        raise HTTPException(status_code=401, detail="Invalid token")

def extract_text_from_pdf(file_content: bytes) -> str:
    try:
        pdf_file = io.BytesIO(file_content)
        pdf_reader = PyPDF2.PdfReader(pdf_file)
        text = ""
        for page in pdf_reader.pages:
            text += page.extract_text()
        return text
    except Exception as e:
        logging.error(f"Error extracting PDF: {e}")
        return ""

async def analyze_resume_with_ai(text: str) -> Dict[str, Any]:
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=str(uuid.uuid4()),
            system_message="You are an expert ATS system and resume analyzer. Extract skills and provide scores."
        ).with_model("openai", "gpt-5.2")
        
        prompt = f"""Analyze this resume and return ONLY a valid JSON object with this exact structure:
{{
  "skills": ["skill1", "skill2", ...],
  "ats_score": 75.5,
  "analysis": "Brief analysis"
}}

Resume text:
{text[:3000]}

Return ONLY the JSON object, no other text."""
        
        message = UserMessage(text=prompt)
        response = await chat.send_message(message)
        
        json_str = response.strip()
        if json_str.startswith("```json"):
            json_str = json_str.split("```json")[1].split("```")[0].strip()
        elif json_str.startswith("```"):
            json_str = json_str.split("```")[1].split("```")[0].strip()
        
        result = json.loads(json_str)
        return result
    except Exception as e:
        logging.error(f"AI analysis error: {e}")
        skills_list = ["Python", "Java", "JavaScript", "React", "Node.js", "SQL", "MongoDB", 
                      "DSA", "System Design", "Communication", "Leadership"]
        found_skills = [skill for skill in skills_list if skill.lower() in text.lower()]
        return {
            "skills": found_skills,
            "ats_score": min(len(found_skills) * 10, 100),
            "analysis": "Basic keyword extraction"
        }

async def generate_feedback_with_ai(user_skills: List[str], company_dna: Dict[str, float], 
                                   readiness_score: float, company_name: str) -> str:
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=str(uuid.uuid4()),
            system_message="You are a placement counselor providing constructive feedback."
        ).with_model("openai", "gpt-5.2")
        
        prompt = f"""Generate transparent, actionable feedback for a student who applied to {company_name}.

Student's skills: {', '.join(user_skills)}
Company DNA requirements: {json.dumps(company_dna)}
Student's readiness score: {readiness_score}%

Provide:
1. Why they weren't shortlisted (specific gaps)
2. Recommended actions (3-4 concrete steps)
3. Estimated time to improve

Keep it encouraging but honest. Max 200 words."""
        
        message = UserMessage(text=prompt)
        response = await chat.send_message(message)
        return response
    except Exception as e:
        logging.error(f"Feedback generation error: {e}")
        return f"Your readiness score ({readiness_score}%) is below the threshold. Focus on improving skills in {', '.join(list(company_dna.keys())[:3])}."

async def generate_roadmap_with_ai(user_skills: List[str], company_dna: Dict[str, float], 
                                  company_name: str) -> List[Dict[str, Any]]:
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=str(uuid.uuid4()),
            system_message="You are a career coach creating personalized learning roadmaps."
        ).with_model("openai", "gpt-5.2")
        
        prompt = f"""Create a 6-week preparation roadmap for {company_name}.

Student's current skills: {', '.join(user_skills)}
Company requirements: {json.dumps(company_dna)}

Return ONLY a JSON array with 6 objects, each having:
{{
  "week_number": 1,
  "skills": ["skill1", "skill2"],
  "resources": ["resource1", "resource2"],
  "tasks": ["task1", "task2"],
  "completed": false
}}

Return ONLY the JSON array, no other text."""
        
        message = UserMessage(text=prompt)
        response = await chat.send_message(message)
        
        json_str = response.strip()
        if json_str.startswith("```json"):
            json_str = json_str.split("```json")[1].split("```")[0].strip()
        elif json_str.startswith("```"):
            json_str = json_str.split("```")[1].split("```")[0].strip()
        
        weeks_data = json.loads(json_str)
        return weeks_data
    except Exception as e:
        logging.error(f"Roadmap generation error: {e}")
        return [
            {
                "week_number": i+1,
                "skills": ["Practice coding", "System design"],
                "resources": ["LeetCode", "GeeksforGeeks"],
                "tasks": ["Solve 20 problems", "Read system design articles"],
                "completed": False
            } for i in range(6)
        ]

# ============= Mock Interview AI Helper Functions =============
def get_interview_questions_for_role(role: str, company_name: Optional[str] = None) -> List[Dict[str, Any]]:
    """Generate role-specific interview questions"""
    base_questions = {
        "Software Engineer": [
            {"id": "se1", "question": "Explain the difference between process and thread. When would you use each?", "category": "technical", "difficulty": "medium", "expected_keywords": ["process", "thread", "memory", "context switch", "parallelism"]},
            {"id": "se2", "question": "Describe a challenging bug you encountered and how you debugged it.", "category": "behavioral", "difficulty": "medium", "expected_keywords": ["debugging", "root cause", "systematic", "testing"]},
            {"id": "se3", "question": "Design a URL shortening service. What components would you need?", "category": "technical", "difficulty": "hard", "expected_keywords": ["database", "hash", "redirect", "scalability", "API"]},
            {"id": "se4", "question": "How do you approach learning a new technology quickly?", "category": "behavioral", "difficulty": "easy", "expected_keywords": ["documentation", "hands-on", "practice", "resources"]},
            {"id": "se5", "question": "Explain time and space complexity. Give an example of a trade-off.", "category": "technical", "difficulty": "medium", "expected_keywords": ["Big O", "time", "space", "trade-off", "algorithm"]},
        ],
        "Data Analyst": [
            {"id": "da1", "question": "Explain the difference between SQL JOIN types with examples.", "category": "technical", "difficulty": "medium", "expected_keywords": ["inner", "outer", "left", "right", "full"]},
            {"id": "da2", "question": "How would you handle missing data in a dataset?", "category": "technical", "difficulty": "medium", "expected_keywords": ["imputation", "deletion", "analysis", "bias"]},
            {"id": "da3", "question": "Describe a time when your analysis influenced a business decision.", "category": "behavioral", "difficulty": "medium", "expected_keywords": ["data", "insight", "decision", "impact"]},
            {"id": "da4", "question": "What metrics would you track to measure user engagement?", "category": "situational", "difficulty": "medium", "expected_keywords": ["DAU", "MAU", "retention", "session", "conversion"]},
            {"id": "da5", "question": "Explain correlation vs causation with an example.", "category": "technical", "difficulty": "easy", "expected_keywords": ["correlation", "causation", "relationship", "experiment"]},
        ],
        "Product Manager": [
            {"id": "pm1", "question": "How do you prioritize features when resources are limited?", "category": "situational", "difficulty": "medium", "expected_keywords": ["framework", "impact", "effort", "stakeholder", "data"]},
            {"id": "pm2", "question": "Describe a product you love. How would you improve it?", "category": "behavioral", "difficulty": "easy", "expected_keywords": ["user", "problem", "solution", "metrics"]},
            {"id": "pm3", "question": "How would you measure the success of a new feature launch?", "category": "technical", "difficulty": "medium", "expected_keywords": ["KPIs", "metrics", "A/B test", "user feedback"]},
            {"id": "pm4", "question": "Walk me through how you would handle conflicting stakeholder requirements.", "category": "situational", "difficulty": "hard", "expected_keywords": ["communication", "trade-off", "alignment", "data-driven"]},
            {"id": "pm5", "question": "What's your approach to understanding user needs?", "category": "behavioral", "difficulty": "easy", "expected_keywords": ["research", "interviews", "analytics", "empathy"]},
        ],
        "Frontend Developer": [
            {"id": "fe1", "question": "Explain the virtual DOM and why React uses it.", "category": "technical", "difficulty": "medium", "expected_keywords": ["virtual DOM", "reconciliation", "performance", "diffing"]},
            {"id": "fe2", "question": "How do you optimize a slow-loading web page?", "category": "technical", "difficulty": "medium", "expected_keywords": ["lazy loading", "caching", "minification", "compression"]},
            {"id": "fe3", "question": "Describe your approach to making a website accessible.", "category": "behavioral", "difficulty": "medium", "expected_keywords": ["ARIA", "semantic HTML", "keyboard", "screen reader"]},
            {"id": "fe4", "question": "What is the CSS box model? Explain with an example.", "category": "technical", "difficulty": "easy", "expected_keywords": ["content", "padding", "border", "margin"]},
            {"id": "fe5", "question": "How do you handle state management in a large application?", "category": "technical", "difficulty": "hard", "expected_keywords": ["Redux", "Context", "state", "props", "global"]},
        ],
        "Backend Developer": [
            {"id": "be1", "question": "Explain RESTful API design principles.", "category": "technical", "difficulty": "medium", "expected_keywords": ["REST", "HTTP methods", "stateless", "resources", "endpoints"]},
            {"id": "be2", "question": "How would you handle database optimization for a slow query?", "category": "technical", "difficulty": "hard", "expected_keywords": ["indexing", "explain", "query plan", "normalization"]},
            {"id": "be3", "question": "Describe how you ensure security in your backend applications.", "category": "behavioral", "difficulty": "medium", "expected_keywords": ["authentication", "authorization", "encryption", "validation"]},
            {"id": "be4", "question": "What is the difference between SQL and NoSQL databases?", "category": "technical", "difficulty": "easy", "expected_keywords": ["relational", "schema", "scalability", "ACID"]},
            {"id": "be5", "question": "How do you design a system for high availability?", "category": "technical", "difficulty": "hard", "expected_keywords": ["redundancy", "load balancing", "failover", "replication"]},
        ],
    }
    
    # Default to Software Engineer if role not found
    questions = base_questions.get(role, base_questions["Software Engineer"])
    
    # Add company context if provided
    if company_name:
        questions = [
            {**q, "question": q["question"].replace("your", f"your work at {company_name}") if "your" in q["question"] else q["question"]}
            for q in questions
        ]
    
    return questions

async def extract_audio_from_video(video_path: str) -> str:
    """Extract audio from video file using ffmpeg"""
    audio_path = video_path.rsplit('.', 1)[0] + '.mp3'
    try:
        process = await asyncio.create_subprocess_exec(
            'ffmpeg', '-i', video_path, '-vn', '-acodec', 'libmp3lame', '-q:a', '4', '-y', audio_path,
            stdout=asyncio.subprocess.DEVNULL,
            stderr=asyncio.subprocess.DEVNULL
        )
        await process.wait()
        if process.returncode == 0 and os.path.exists(audio_path):
            return audio_path
    except Exception as e:
        logging.error(f"Audio extraction error: {e}")
    return ""

async def transcribe_audio(audio_path: str) -> str:
    """Transcribe audio to text using OpenAI Whisper"""
    try:
        stt = OpenAISpeechToText(api_key=EMERGENT_LLM_KEY)
        with open(audio_path, "rb") as audio_file:
            response = await stt.transcribe(
                file=audio_file,
                model="whisper-1",
                response_format="json",
                language="en"
            )
        return response.text
    except Exception as e:
        logging.error(f"Transcription error: {e}")
        return ""

def analyze_performance_heuristics(transcript: str, response_latency_ms: int, audio_duration_ms: int) -> Dict[str, Any]:
    """Analyze performance metrics using heuristics (no emotion detection)"""
    
    # Filler words analysis
    filler_words = ["um", "uh", "like", "you know", "basically", "actually", "sort of", "kind of", "I mean", "so", "well"]
    words = transcript.lower().split()
    total_words = len(words)
    filler_count = sum(1 for word in words if word.strip('.,!?') in filler_words)
    filler_ratio = (filler_count / max(total_words, 1)) * 100
    filler_score = max(0, 100 - (filler_ratio * 5))  # Penalize filler words
    
    # Response latency score (ideal: 1-3 seconds)
    latency_seconds = response_latency_ms / 1000
    if latency_seconds < 1:
        latency_score = 70  # Too quick, might be unprepared
    elif latency_seconds <= 3:
        latency_score = 100  # Ideal thinking time
    elif latency_seconds <= 5:
        latency_score = 85
    elif latency_seconds <= 10:
        latency_score = 70
    else:
        latency_score = max(40, 100 - (latency_seconds - 3) * 5)
    
    # Speech fluency (words per minute)
    duration_minutes = max(audio_duration_ms / 60000, 0.1)
    wpm = total_words / duration_minutes
    if 120 <= wpm <= 160:  # Ideal speaking pace
        fluency_score = 100
    elif 100 <= wpm < 120 or 160 < wpm <= 180:
        fluency_score = 85
    elif 80 <= wpm < 100 or 180 < wpm <= 200:
        fluency_score = 70
    else:
        fluency_score = max(40, 100 - abs(wpm - 140) / 2)
    
    # Pause/hesitation detection (multiple consecutive periods or long pauses indicated by punctuation)
    pause_indicators = transcript.count('...') + transcript.count('. . .') + transcript.count('—')
    hesitation_ratio = (pause_indicators / max(total_words / 10, 1)) * 100
    hesitation_score = max(0, 100 - (hesitation_ratio * 10))
    
    # Answer structure (presence of clear points, examples, conclusions)
    structure_indicators = [
        "first" in transcript.lower(),
        "second" in transcript.lower() or "then" in transcript.lower(),
        "example" in transcript.lower() or "instance" in transcript.lower(),
        "because" in transcript.lower() or "reason" in transcript.lower(),
        "conclusion" in transcript.lower() or "summary" in transcript.lower() or "finally" in transcript.lower(),
    ]
    structure_score = (sum(structure_indicators) / len(structure_indicators)) * 100
    
    # Calculate overall performance score
    overall_score = (
        latency_score * 0.15 +
        fluency_score * 0.25 +
        hesitation_score * 0.20 +
        filler_score * 0.20 +
        structure_score * 0.20
    )
    
    observations = []
    if filler_ratio > 5:
        observations.append(f"High usage of filler words ({filler_count} detected)")
    if latency_seconds > 5:
        observations.append("Consider starting your response more promptly")
    if wpm < 100:
        observations.append("Speaking pace is slow - try to be more confident")
    elif wpm > 180:
        observations.append("Speaking pace is fast - slow down for clarity")
    if not any(structure_indicators[:2]):
        observations.append("Structure your answers with clear points")
    if hesitation_ratio > 3:
        observations.append("Reduce pauses and hesitations for smoother delivery")
    
    if not observations:
        observations.append("Good overall presentation delivery")
    
    return {
        "score": round(overall_score, 1),
        "response_latency_score": round(latency_score, 1),
        "speech_fluency_score": round(fluency_score, 1),
        "hesitation_score": round(hesitation_score, 1),
        "filler_word_score": round(filler_score, 1),
        "answer_structure_score": round(structure_score, 1),
        "breakdown": {
            "words_per_minute": round(wpm, 1),
            "filler_word_count": filler_count,
            "total_words": total_words,
            "response_latency_seconds": round(latency_seconds, 2),
            "audio_duration_seconds": round(audio_duration_ms / 1000, 2)
        },
        "observations": observations
    }

async def analyze_capability_with_ai(transcript: str, question: Dict[str, Any], role: str) -> Dict[str, Any]:
    """Analyze technical capability using GPT-5.2"""
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=str(uuid.uuid4()),
            system_message="""You are an expert technical interviewer. Analyze the candidate's answer objectively.
Be fair and constructive. Score based on actual content quality, not just length."""
        ).with_model("openai", "gpt-5.2")
        
        expected_keywords = question.get("expected_keywords", [])
        
        prompt = f"""Analyze this interview answer for a {role} position.

Question: {question['question']}
Category: {question['category']}
Difficulty: {question['difficulty']}
Expected concepts: {', '.join(expected_keywords)}

Candidate's Answer:
{transcript}

Evaluate and return ONLY a JSON object with this exact structure:
{{
  "technical_correctness": <0-100 score>,
  "concept_clarity": <0-100 score>,
  "depth_of_explanation": <0-100 score>,
  "domain_terminology": <0-100 score>,
  "keywords_matched": ["list of expected keywords found"],
  "keywords_missing": ["list of expected keywords not found"],
  "strengths": ["2-3 specific strengths"],
  "improvements": ["2-3 specific areas to improve"]
}}

Be objective. An empty or irrelevant answer should score near 0. A perfect answer should score near 100.
Return ONLY the JSON, no other text."""

        message = UserMessage(text=prompt)
        response = await chat.send_message(message)
        
        json_str = response.strip()
        if json_str.startswith("```json"):
            json_str = json_str.split("```json")[1].split("```")[0].strip()
        elif json_str.startswith("```"):
            json_str = json_str.split("```")[1].split("```")[0].strip()
        
        analysis = json.loads(json_str)
        
        # Calculate overall capability score
        overall_score = (
            analysis.get("technical_correctness", 50) * 0.35 +
            analysis.get("concept_clarity", 50) * 0.25 +
            analysis.get("depth_of_explanation", 50) * 0.25 +
            analysis.get("domain_terminology", 50) * 0.15
        )
        
        return {
            "score": round(overall_score, 1),
            "technical_correctness": analysis.get("technical_correctness", 50),
            "concept_clarity": analysis.get("concept_clarity", 50),
            "depth_of_explanation": analysis.get("depth_of_explanation", 50),
            "domain_terminology": analysis.get("domain_terminology", 50),
            "breakdown": {
                "keywords_matched": analysis.get("keywords_matched", []),
                "keywords_missing": analysis.get("keywords_missing", [])
            },
            "strengths": analysis.get("strengths", ["Good attempt"]),
            "improvements": analysis.get("improvements", ["Practice more detailed responses"])
        }
    except Exception as e:
        logging.error(f"Capability analysis error: {e}")
        # Fallback heuristic analysis
        words = transcript.split()
        word_count = len(words)
        keyword_matches = sum(1 for kw in question.get("expected_keywords", []) if kw.lower() in transcript.lower())
        
        base_score = min(word_count / 3, 40)  # Basic length score
        keyword_score = (keyword_matches / max(len(question.get("expected_keywords", [])), 1)) * 40
        
        return {
            "score": round(base_score + keyword_score, 1),
            "technical_correctness": round(base_score + keyword_score, 1),
            "concept_clarity": round(base_score, 1),
            "depth_of_explanation": round(min(word_count / 5, 50), 1),
            "domain_terminology": round(keyword_score, 1),
            "breakdown": {"keywords_matched": [], "keywords_missing": question.get("expected_keywords", [])},
            "strengths": ["Attempted to answer"],
            "improvements": ["Provide more detailed technical explanations"]
        }

def classify_gap(capability_score: float, performance_score: float) -> Dict[str, Any]:
    """Classify the gap between capability and performance"""
    
    HIGH_THRESHOLD = 65
    LOW_THRESHOLD = 45
    
    cap_high = capability_score >= HIGH_THRESHOLD
    perf_high = performance_score >= HIGH_THRESHOLD
    cap_low = capability_score < LOW_THRESHOLD
    perf_low = performance_score < LOW_THRESHOLD
    
    if cap_high and perf_low:
        gap_type = "confidence_gap"
        explanation = "You demonstrate strong technical knowledge but struggle to present it effectively. This is a confidence and communication gap, not a knowledge problem."
        recommendations = [
            "Practice speaking your thoughts out loud while solving problems",
            "Record yourself answering questions and review for improvement",
            "Join mock interview groups to build presentation confidence",
            "Use structured frameworks like STAR for behavioral questions",
            "Focus on breathing and pacing during responses"
        ]
    elif cap_low and perf_high:
        gap_type = "capability_risk"
        explanation = "You present yourself well but your technical depth needs strengthening. Focus on building stronger foundational knowledge."
        recommendations = [
            "Dedicate focused study time to core concepts",
            "Practice coding problems daily on platforms like LeetCode",
            "Build projects to apply theoretical knowledge",
            "Review fundamentals of data structures and algorithms",
            "Seek mentorship from experienced professionals"
        ]
    elif cap_high and perf_high:
        gap_type = "job_ready"
        explanation = "Excellent! You demonstrate both strong technical capability and confident presentation. You're well-prepared for interviews."
        recommendations = [
            "Continue practicing to maintain your edge",
            "Help others to solidify your understanding",
            "Explore advanced topics in your domain",
            "Consider mock interviews with industry professionals",
            "Stay updated with latest industry trends"
        ]
    else:  # cap_low and perf_low
        gap_type = "needs_training"
        explanation = "Both technical knowledge and interview presentation need development. Focus on systematic improvement in both areas."
        recommendations = [
            "Start with fundamental concept review",
            "Create a structured 4-6 week study plan",
            "Practice explaining concepts to others regularly",
            "Record and review your mock interviews",
            "Consider joining study groups or bootcamps",
            "Focus on one area at a time to avoid overwhelm"
        ]
    
    return {
        "gap_type": gap_type,
        "capability_score": round(capability_score, 1),
        "performance_score": round(performance_score, 1),
        "explanation": explanation,
        "recommendations": recommendations
    }

async def generate_overall_feedback(capability_analysis: Dict, performance_analysis: Dict, gap_classification: Dict, role: str) -> str:
    """Generate comprehensive feedback using AI"""
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=str(uuid.uuid4()),
            system_message="You are a supportive career coach providing actionable interview feedback."
        ).with_model("openai", "gpt-5.2")
        
        prompt = f"""Generate personalized interview feedback for a {role} candidate.

Capability Score: {capability_analysis['score']}/100
Performance Score: {performance_analysis['score']}/100
Gap Classification: {gap_classification['gap_type'].replace('_', ' ').title()}

Capability Details:
- Technical Correctness: {capability_analysis['technical_correctness']}%
- Concept Clarity: {capability_analysis['concept_clarity']}%
- Strengths: {', '.join(capability_analysis.get('strengths', []))}
- Improvements: {', '.join(capability_analysis.get('improvements', []))}

Performance Details:
- Speech Fluency: {performance_analysis['speech_fluency_score']}%
- Answer Structure: {performance_analysis['answer_structure_score']}%
- Observations: {', '.join(performance_analysis.get('observations', []))}

Write 3-4 sentences of encouraging, actionable feedback. Be specific and constructive. Focus on the most impactful changes they can make. Keep it under 100 words."""

        message = UserMessage(text=prompt)
        response = await chat.send_message(message)
        return response.strip()
    except Exception as e:
        logging.error(f"Feedback generation error: {e}")
        return f"Based on your interview, your capability score is {capability_analysis['score']}% and performance score is {performance_analysis['score']}%. Focus on {gap_classification['recommendations'][0].lower()} to improve."

import asyncio

# ============= Auth Routes =============
@api_router.post("/auth/signup")
async def signup(user_data: UserSignup):
    existing = await db.users.find_one({"email": user_data.email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user = User(
        email=user_data.email,
        name=user_data.name,
        role=user_data.role,
        company_name=user_data.company_name,
        graduation_year=user_data.graduation_year,
        current_company=user_data.current_company,
        college=user_data.college
    )
    
    user_dict = user.model_dump()
    user_dict["password"] = hash_password(user_data.password)
    user_dict["created_at"] = user_dict["created_at"].isoformat()
    
    await db.users.insert_one(user_dict)
    
    token = create_token(user.id, user.email, user.role)
    return {"token": token, "user": user.model_dump()}

@api_router.post("/auth/login")
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email}, {"_id": 0})
    if not user or not verify_password(credentials.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_token(user["id"], user["email"], user["role"])
    user_data = User(**user)
    return {"token": token, "user": user_data.model_dump()}

@api_router.get("/auth/me")
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user

# ============= Company Routes =============
@api_router.post("/companies/pre-drive-form")
async def submit_pre_drive_form(form_data: PreDriveForm, current_user: User = Depends(get_current_user)):
    if current_user.role != "company":
        raise HTTPException(status_code=403, detail="Only companies can submit this form")
    
    company = await db.companies.find_one({"company_user_id": current_user.id}, {"_id": 0})
    if not company:
        # Create company profile if doesn't exist
        company_id = str(uuid.uuid4())
        company = {
            "id": company_id,
            "name": current_user.company_name or current_user.name,
            "company_user_id": current_user.id,
            "logo": "https://via.placeholder.com/200x80/6366f1/ffffff?text=" + (current_user.company_name or "Company"),
            "roles": [],
            "dna": {},
            "readiness_threshold": 70,
            "required_skills": [],
            "description": "Company description",
            "pre_drive_forms": [],
            "post_drive_feedback": [],
            "trust_index": 0
        }
        await db.companies.insert_one(company)
    
    # Add pre-drive form
    form_dict = form_data.model_dump()
    form_dict["submitted_at"] = datetime.now(timezone.utc).isoformat()
    form_dict["id"] = str(uuid.uuid4())
    
    # Update DNA based on form
    dna = form_data.interview_focus
    
    await db.companies.update_one(
        {"id": company["id"]},
        {
            "$push": {"pre_drive_forms": form_dict},
            "$set": {
                "dna": dna,
                "required_skills": [s["skill"] for s in form_data.must_have_skills],
                "readiness_threshold": form_data.expected_readiness
            }
        }
    )
    
    return {"message": "Pre-drive form submitted successfully", "form_id": form_dict["id"]}

@api_router.post("/companies/post-drive-feedback")
async def submit_post_drive_feedback(feedback: PostDriveFeedback, current_user: User = Depends(get_current_user)):
    if current_user.role != "company":
        raise HTTPException(status_code=403, detail="Only companies can submit feedback")
    
    company = await db.companies.find_one({"company_user_id": current_user.id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    feedback_dict = feedback.model_dump()
    feedback_dict["submitted_at"] = datetime.now(timezone.utc).isoformat()
    feedback_dict["id"] = str(uuid.uuid4())
    
    # Calculate trust index
    trust_score = (
        feedback.satisfaction_score * 0.4 +
        feedback.skill_match_accuracy * 0.3 +
        feedback.platform_feedback.get("screeningAccuracy", 50) * 0.15 +
        (feedback.conversion_rate if feedback.conversion_rate else 50) * 0.15
    )
    
    await db.companies.update_one(
        {"id": company["id"]},
        {
            "$push": {"post_drive_feedback": feedback_dict},
            "$set": {"trust_index": trust_score}
        }
    )
    
    return {"message": "Feedback submitted successfully", "trust_index": trust_score}

@api_router.get("/companies/dashboard")
async def get_company_dashboard(current_user: User = Depends(get_current_user)):
    if current_user.role != "company":
        raise HTTPException(status_code=403, detail="Access denied")
    
    company = await db.companies.find_one({"company_user_id": current_user.id}, {"_id": 0})
    if not company:
        return {"message": "No company profile found"}
    
    # Get drives and applications
    drives = await db.placement_drives.find({"company_id": company["id"]}, {"_id": 0}).to_list(100)
    applications = await db.applications.find({"company_id": company["id"]}, {"_id": 0}).to_list(1000)
    
    # Calculate metrics
    total_drives = len(drives)
    avg_satisfaction = 0
    if company.get("post_drive_feedback"):
        avg_satisfaction = sum(f["satisfaction_score"] for f in company["post_drive_feedback"]) / len(company["post_drive_feedback"])
    
    shortlisted_count = len([a for a in applications if a["status"] == "shortlisted"])
    
    return {
        "company": company,
        "metrics": {
            "total_drives": total_drives,
            "avg_satisfaction": round(avg_satisfaction, 1),
            "total_applications": len(applications),
            "shortlisted": shortlisted_count,
            "trust_index": company.get("trust_index", 0)
        },
        "recent_drives": drives[:5],
        "dna_profile": company.get("dna", {})
    }

# ============= Alumni Routes =============
@api_router.post("/alumni/company-insights")
async def submit_company_insights(insight: AlumniInsight, current_user: User = Depends(get_current_user)):
    if current_user.role != "alumni":
        raise HTTPException(status_code=403, detail="Only alumni can submit insights")
    
    insight_dict = insight.model_dump()
    insight_dict["alumni_id"] = current_user.id
    insight_dict["alumni_name"] = current_user.name
    insight_dict["submitted_at"] = datetime.now(timezone.utc).isoformat()
    insight_dict["id"] = str(uuid.uuid4())
    
    await db.alumni_insights.insert_one(insight_dict)
    
    # Update alumni impact score
    await db.users.update_one(
        {"id": current_user.id},
        {"$inc": {"impact_score": 10}}
    )
    
    return {"message": "Insight submitted successfully", "id": insight_dict["id"]}

@api_router.get("/alumni/review-queue")
async def get_review_queue(current_user: User = Depends(get_current_user)):
    if current_user.role != "alumni":
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Get students targeting alumni's company
    students = await db.users.find(
        {"role": "student", "resume_id": {"$exists": True}},
        {"_id": 0}
    ).limit(10).to_list(10)
    
    # Get their applications
    for student in students:
        applications = await db.applications.find(
            {"user_id": student["id"]},
            {"_id": 0}
        ).limit(3).to_list(3)
        student["applications"] = applications
    
    return {"students": students}

@api_router.post("/alumni/validate-profile/{student_id}")
async def validate_profile(student_id: str, validation: ProfileValidation, current_user: User = Depends(get_current_user)):
    if current_user.role != "alumni":
        raise HTTPException(status_code=403, detail="Only alumni can validate profiles")
    
    validation_dict = validation.model_dump()
    validation_dict["alumni_id"] = current_user.id
    validation_dict["alumni_name"] = current_user.name
    validation_dict["submitted_at"] = datetime.now(timezone.utc).isoformat()
    validation_dict["id"] = str(uuid.uuid4())
    
    await db.profile_validations.insert_one(validation_dict)
    
    # Update student readiness score
    await db.users.update_one(
        {"id": student_id},
        {"$set": {"readiness_score": validation.readiness_score}}
    )
    
    # Update alumni impact
    await db.users.update_one(
        {"id": current_user.id},
        {"$inc": {"impact_score": 5}}
    )
    
    return {"message": "Profile validated successfully"}

@api_router.post("/alumni/industry-trends")
async def submit_industry_trends(trends: TrendReport, current_user: User = Depends(get_current_user)):
    if current_user.role != "alumni":
        raise HTTPException(status_code=403, detail="Only alumni can submit trends")
    
    trend_dict = trends.model_dump()
    trend_dict["alumni_id"] = current_user.id
    trend_dict["alumni_name"] = current_user.name
    trend_dict["submitted_at"] = datetime.now(timezone.utc).isoformat()
    trend_dict["id"] = str(uuid.uuid4())
    
    await db.industry_trends.insert_one(trend_dict)
    
    await db.users.update_one(
        {"id": current_user.id},
        {"$inc": {"impact_score": 15}}
    )
    
    return {"message": "Trends submitted successfully"}

@api_router.get("/alumni/dashboard")
async def get_alumni_dashboard(current_user: User = Depends(get_current_user)):
    if current_user.role != "alumni":
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Get alumni contributions
    insights_count = await db.alumni_insights.count_documents({"alumni_id": current_user.id})
    validations_count = await db.profile_validations.count_documents({"alumni_id": current_user.id})
    trends_count = await db.industry_trends.count_documents({"alumni_id": current_user.id})
    
    impact_score = current_user.readiness_score  # Using readiness_score field for impact
    
    # Get leaderboard
    top_alumni = await db.users.find(
        {"role": "alumni"},
        {"_id": 0, "name": 1, "readiness_score": 1}
    ).sort("readiness_score", -1).limit(10).to_list(10)
    
    return {
        "contributions": {
            "insights": insights_count,
            "validations": validations_count,
            "trends": trends_count,
            "total": insights_count + validations_count + trends_count
        },
        "impact_score": impact_score,
        "leaderboard": top_alumni
    }

# ============= TPO Routes =============
@api_router.get("/tpo/dashboard")
async def get_tpo_dashboard(current_user: User = Depends(get_current_user)):
    if current_user.role != "tpo":
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Get all students
    students = await db.users.find({"role": "student"}, {"_id": 0}).to_list(1000)
    companies = await db.companies.find({}, {"_id": 0}).to_list(100)
    applications = await db.applications.find({}, {"_id": 0}).to_list(10000)
    
    # Calculate KPIs
    total_students = len(students)
    students_with_resume = len([s for s in students if s.get("resume_id")])
    placed_students = len(set(a["user_id"] for a in applications if a["status"] == "shortlisted"))
    
    placement_rate = (placed_students / total_students * 100) if total_students > 0 else 0
    
    # Average readiness
    avg_readiness = sum(s.get("readiness_score", 0) for s in students) / total_students if total_students > 0 else 0
    
    # Company trust scores
    company_trust = [{"name": c["name"], "trust_index": c.get("trust_index", 0)} for c in companies]
    
    return {
        "kpis": {
            "total_students": total_students,
            "placement_rate": round(placement_rate, 1),
            "avg_readiness": round(avg_readiness, 1),
            "total_companies": len(companies),
            "total_applications": len(applications)
        },
        "company_trust": sorted(company_trust, key=lambda x: x["trust_index"], reverse=True)[:10]
    }

@api_router.get("/tpo/company-readiness-distribution")
async def get_company_readiness_distribution(current_user: User = Depends(get_current_user)):
    if current_user.role != "tpo":
        raise HTTPException(status_code=403, detail="Access denied")
    
    companies = await db.companies.find({}, {"_id": 0}).to_list(100)
    students = await db.users.find({"role": "student"}, {"_id": 0}).to_list(1000)
    
    distribution = []
    for company in companies:
        threshold = company.get("readiness_threshold", 70)
        
        # Count students in different readiness buckets
        ranges = {
            "0-20": 0, "20-40": 0, "40-60": 0, "60-80": 0, "80-100": 0
        }
        
        for student in students:
            score = student.get("readiness_score", 0)
            if score < 20:
                ranges["0-20"] += 1
            elif score < 40:
                ranges["20-40"] += 1
            elif score < 60:
                ranges["40-60"] += 1
            elif score < 80:
                ranges["60-80"] += 1
            else:
                ranges["80-100"] += 1
        
        ready_count = ranges["60-80"] + ranges["80-100"] if threshold <= 70 else ranges["80-100"]
        ready_percentage = (ready_count / len(students) * 100) if students else 0
        
        distribution.append({
            "company": company["name"],
            "threshold": threshold,
            "distribution": ranges,
            "ready_percentage": round(ready_percentage, 1)
        })
    
    return {"distribution": distribution}

@api_router.get("/tpo/student-skill-gaps")
async def get_student_skill_gaps(current_user: User = Depends(get_current_user)):
    if current_user.role != "tpo":
        raise HTTPException(status_code=403, detail="Access denied")
    
    students = await db.users.find({"role": "student"}, {"_id": 0}).to_list(1000)
    
    # Common skills to track
    all_skills = ["Python", "Java", "JavaScript", "DSA", "System Design", "React", "Node.js", "MongoDB", "Communication", "Projects"]
    
    skill_gaps = {}
    for skill in all_skills:
        students_lacking = len([s for s in students if skill not in s.get("skills", [])])
        skill_gaps[skill] = {
            "lacking_count": students_lacking,
            "percentage": round(students_lacking / len(students) * 100, 1) if students else 0
        }
    
    # Sort by percentage
    sorted_gaps = sorted(skill_gaps.items(), key=lambda x: x[1]["percentage"], reverse=True)
    
    return {"skill_gaps": dict(sorted_gaps[:10])}

@api_router.get("/tpo/branch-performance")
async def get_branch_performance(current_user: User = Depends(get_current_user)):
    if current_user.role != "tpo":
        raise HTTPException(status_code=403, detail="Access denied")
    
    # For demo, generate sample data
    branches = ["CSE", "IT", "ECE", "Mechanical", "Civil"]
    performance = []
    
    for branch in branches:
        performance.append({
            "branch": branch,
            "total_students": 120 if branch in ["CSE", "IT"] else 80,
            "placed": 108 if branch == "CSE" else 76 if branch == "IT" else 50,
            "placement_percentage": 90 if branch == "CSE" else 80 if branch == "IT" else 62,
            "avg_package": 8.5 if branch == "CSE" else 7.2 if branch == "IT" else 5.5,
            "avg_readiness": 78 if branch == "CSE" else 72 if branch == "IT" else 65
        })
    
    return {"branch_performance": performance}

@api_router.get("/tpo/company-trust-index")
async def get_company_trust_index(current_user: User = Depends(get_current_user)):
    if current_user.role != "tpo":
        raise HTTPException(status_code=403, detail="Access denied")
    
    companies = await db.companies.find({}, {"_id": 0, "name": 1, "trust_index": 1}).to_list(100)
    
    trust_data = [
        {"company": c["name"], "trust_score": c.get("trust_index", 50)}
        for c in companies
    ]
    
    return {"trust_index": sorted(trust_data, key=lambda x: x["trust_score"], reverse=True)}

@api_router.get("/tpo/student-readiness-funnel")
async def get_student_readiness_funnel(current_user: User = Depends(get_current_user)):
    if current_user.role != "tpo":
        raise HTTPException(status_code=403, detail="Access denied")
    
    students = await db.users.find({"role": "student"}, {"_id": 0}).to_list(1000)
    applications = await db.applications.find({}, {"_id": 0}).to_list(10000)
    
    total = len(students)
    with_resume = len([s for s in students if s.get("resume_id")])
    readiness_50 = len([s for s in students if s.get("readiness_score", 0) >= 50])
    readiness_70 = len([s for s in students if s.get("readiness_score", 0) >= 70])
    applied = len(set(a["user_id"] for a in applications))
    shortlisted = len(set(a["user_id"] for a in applications if a["status"] == "shortlisted"))
    
    funnel = [
        {"stage": "Total Students", "count": total, "percentage": 100},
        {"stage": "Resume Uploaded", "count": with_resume, "percentage": round(with_resume/total*100, 1) if total else 0},
        {"stage": "Readiness >50%", "count": readiness_50, "percentage": round(readiness_50/total*100, 1) if total else 0},
        {"stage": "Readiness >70%", "count": readiness_70, "percentage": round(readiness_70/total*100, 1) if total else 0},
        {"stage": "Applied", "count": applied, "percentage": round(applied/total*100, 1) if total else 0},
        {"stage": "Shortlisted", "count": shortlisted, "percentage": round(shortlisted/total*100, 1) if total else 0}
    ]
    
    return {"funnel": funnel}

@api_router.get("/tpo/alumni-insights")
async def get_alumni_insights(current_user: User = Depends(get_current_user)):
    if current_user.role != "tpo":
        raise HTTPException(status_code=403, detail="Access denied")
    
    insights = await db.alumni_insights.find({}, {"_id": 0}).to_list(100)
    trends = await db.industry_trends.find({}, {"_id": 0}).to_list(50)
    
    # Count active alumni
    alumni_count = await db.users.count_documents({"role": "alumni"})
    
    return {
        "total_alumni": alumni_count,
        "total_insights": len(insights),
        "total_trends": len(trends),
        "recent_insights": insights[:10],
        "recent_trends": trends[:5]
    }

@api_router.get("/tpo/fairness-reports")
async def get_fairness_reports(current_user: User = Depends(get_current_user)):
    if current_user.role != "tpo":
        raise HTTPException(status_code=403, detail="Access denied")
    
    applications = await db.applications.find({}, {"_id": 0}).to_list(10000)
    students = await db.users.find({"role": "student"}, {"_id": 0}).to_list(1000)
    
    # CGPA bias analysis (simplified)
    cgpa_correlation = []
    for app in applications[:20]:
        student = next((s for s in students if s["id"] == app["user_id"]), None)
        if student:
            cgpa_correlation.append({
                "cgpa": 7.5 + (app["readiness_score"] / 100),  # Simulated
                "selected": 1 if app["status"] == "shortlisted" else 0
            })
    
    # Branch fairness (sample data)
    branch_fairness = [
        {"branch": "CSE", "applications": 450, "selected": 135, "fairness_score": 85},
        {"branch": "IT", "applications": 380, "selected": 95, "fairness_score": 82},
        {"branch": "ECE", "applications": 220, "selected": 44, "fairness_score": 78},
    ]
    
    return {
        "cgpa_bias": cgpa_correlation,
        "branch_fairness": branch_fairness,
        "overall_fairness_score": 82
    }

# ============= Existing Student Routes (kept for backward compatibility) =============
@api_router.get("/companies")
async def get_companies(current_user: User = Depends(get_current_user)):
    companies = await db.companies.find({}, {"_id": 0}).to_list(100)
    return companies

@api_router.get("/companies/{company_id}")
async def get_company(company_id: str, current_user: User = Depends(get_current_user)):
    company = await db.companies.find_one({"id": company_id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    return company

@api_router.get("/companies/{company_id}/match")
async def get_company_match(company_id: str, current_user: User = Depends(get_current_user)):
    company = await db.companies.find_one({"id": company_id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    user_skills = set(current_user.skills)
    required_skills = set(company["required_skills"])
    
    if not required_skills:
        match_score = 50
    else:
        matched = len(user_skills.intersection(required_skills))
        match_score = (matched / len(required_skills)) * 100
    
    skill_gaps = list(required_skills - user_skills)
    
    return {
        "match_score": round(match_score, 1),
        "matched_skills": list(user_skills.intersection(required_skills)),
        "skill_gaps": skill_gaps
    }

@api_router.post("/resume/upload")
async def upload_resume(file: UploadFile = File(...), current_user: User = Depends(get_current_user)):
    if not file.filename.endswith(('.pdf', '.PDF')):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")
    
    content = await file.read()
    text = extract_text_from_pdf(content)
    
    if not text:
        raise HTTPException(status_code=400, detail="Could not extract text from PDF")
    
    analysis = await analyze_resume_with_ai(text)
    
    resume_id = str(uuid.uuid4())
    resume_dict = {
        "id": resume_id,
        "user_id": current_user.id,
        "filename": file.filename,
        "extracted_text": text[:5000],
        "skills": analysis["skills"],
        "ats_score": analysis["ats_score"],
        "uploaded_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.resumes.insert_one(resume_dict)
    await db.users.update_one(
        {"id": current_user.id},
        {"$set": {"resume_id": resume_id, "skills": analysis["skills"]}}
    )
    
    return resume_dict

@api_router.get("/resume/my")
async def get_my_resume(current_user: User = Depends(get_current_user)):
    if not current_user.resume_id:
        raise HTTPException(status_code=404, detail="No resume uploaded")
    
    resume = await db.resumes.find_one({"id": current_user.resume_id}, {"_id": 0})
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    
    return resume

@api_router.post("/applications")
async def create_application(company_id: str, current_user: User = Depends(get_current_user)):
    company = await db.companies.find_one({"id": company_id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    existing = await db.applications.find_one(
        {"user_id": current_user.id, "company_id": company_id},
        {"_id": 0}
    )
    if existing:
        raise HTTPException(status_code=400, detail="Already applied to this company")
    
    user_skills = set(current_user.skills)
    required_skills = set(company["required_skills"])
    
    if required_skills:
        matched = len(user_skills.intersection(required_skills))
        readiness_score = (matched / len(required_skills)) * 100
    else:
        readiness_score = 50
    
    threshold = company["readiness_threshold"]
    if readiness_score >= threshold:
        status = "shortlisted"
        feedback = None
    elif readiness_score >= threshold - 20:
        status = "under_review"
        feedback = None
    else:
        status = "rejected"
        feedback = await generate_feedback_with_ai(
            current_user.skills,
            company["dna"],
            readiness_score,
            company["name"]
        )
    
    application_dict = {
        "id": str(uuid.uuid4()),
        "user_id": current_user.id,
        "company_id": company_id,
        "status": status,
        "readiness_score": readiness_score,
        "feedback": feedback,
        "applied_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.applications.insert_one(application_dict)
    
    return application_dict

@api_router.get("/applications/my")
async def get_my_applications(current_user: User = Depends(get_current_user)):
    applications = await db.applications.find(
        {"user_id": current_user.id},
        {"_id": 0}
    ).to_list(100)
    
    for app in applications:
        company = await db.companies.find_one({"id": app["company_id"]}, {"_id": 0})
        if company:
            app["company"] = company
    
    return applications

@api_router.get("/applications/{application_id}")
async def get_application(application_id: str, current_user: User = Depends(get_current_user)):
    app = await db.applications.find_one(
        {"id": application_id, "user_id": current_user.id},
        {"_id": 0}
    )
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
    
    company = await db.companies.find_one({"id": app["company_id"]}, {"_id": 0})
    if company:
        app["company"] = company
    
    return app

@api_router.post("/roadmaps/generate")
async def generate_roadmap(company_id: str, current_user: User = Depends(get_current_user)):
    company = await db.companies.find_one({"id": company_id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    existing = await db.roadmaps.find_one(
        {"user_id": current_user.id, "company_id": company_id},
        {"_id": 0}
    )
    if existing:
        return existing
    
    weeks = await generate_roadmap_with_ai(
        current_user.skills,
        company["dna"],
        company["name"]
    )
    
    roadmap_dict = {
        "id": str(uuid.uuid4()),
        "user_id": current_user.id,
        "company_id": company_id,
        "weeks": weeks,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.roadmaps.insert_one(roadmap_dict)
    
    return roadmap_dict

@api_router.get("/roadmaps/my")
async def get_my_roadmaps(current_user: User = Depends(get_current_user)):
    roadmaps = await db.roadmaps.find(
        {"user_id": current_user.id},
        {"_id": 0}
    ).to_list(100)
    
    for roadmap in roadmaps:
        company = await db.companies.find_one({"id": roadmap["company_id"]}, {"_id": 0})
        if company:
            roadmap["company"] = company
    
    return roadmaps

@api_router.put("/roadmaps/{roadmap_id}/progress")
async def update_roadmap_progress(
    roadmap_id: str,
    week_number: int,
    completed: bool,
    current_user: User = Depends(get_current_user)
):
    roadmap = await db.roadmaps.find_one(
        {"id": roadmap_id, "user_id": current_user.id},
        {"_id": 0}
    )
    if not roadmap:
        raise HTTPException(status_code=404, detail="Roadmap not found")
    
    for week in roadmap["weeks"]:
        if week["week_number"] == week_number:
            week["completed"] = completed
            break
    
    await db.roadmaps.update_one(
        {"id": roadmap_id},
        {"$set": {"weeks": roadmap["weeks"]}}
    )
    
    return {"success": True}

@api_router.get("/interviews/{company_id}/questions")
async def get_interview_questions(company_id: str, current_user: User = Depends(get_current_user)):
    company = await db.companies.find_one({"id": company_id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    questions = [
        {"id": "1", "question": f"Explain a challenging project you've worked on relevant to {company['name']}."},
        {"id": "2", "question": "What are your strongest technical skills and how have you applied them?"},
        {"id": "3", "question": f"Why do you want to work at {company['name']}?"},
        {"id": "4", "question": "Describe a situation where you had to learn a new technology quickly."},
        {"id": "5", "question": "How do you approach problem-solving in high-pressure situations?"}
    ]
    
    return {"questions": questions, "company": company}

@api_router.post("/interviews/submit")
async def submit_interview(
    company_id: str,
    answers: List[Dict[str, str]],
    current_user: User = Depends(get_current_user)
):
    company = await db.companies.find_one({"id": company_id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    total_score = 0
    for answer in answers:
        answer_text = answer.get("answer", "")
        score = min(len(answer_text.split()) / 50 * 20, 20)
        total_score += score
    
    interview_dict = {
        "id": str(uuid.uuid4()),
        "user_id": current_user.id,
        "company_id": company_id,
        "questions": [],
        "answers": answers,
        "score": total_score,
        "feedback": f"Your interview score is {total_score}/100. {'Excellent!' if total_score > 70 else 'Good effort! Practice more detailed responses.'}",
        "completed_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.interviews.insert_one(interview_dict)
    
    return interview_dict

@api_router.get("/interviews/history")
async def get_interview_history(current_user: User = Depends(get_current_user)):
    interviews = await db.interviews.find(
        {"user_id": current_user.id},
        {"_id": 0}
    ).to_list(100)
    
    for interview in interviews:
        company = await db.companies.find_one({"id": interview["company_id"]}, {"_id": 0})
        if company:
            interview["company"] = company
    
    return interviews

@api_router.get("/analytics/readiness")
async def get_readiness_score(current_user: User = Depends(get_current_user)):
    resume_score = 0
    if current_user.resume_id:
        resume = await db.resumes.find_one({"id": current_user.resume_id}, {"_id": 0})
        if resume:
            resume_score = resume["ats_score"]
    
    skill_score = min(len(current_user.skills) / 15 * 100, 100)
    
    interviews = await db.interviews.find({"user_id": current_user.id}, {"_id": 0}).to_list(10)
    interview_score = 0
    if interviews:
        interview_score = sum(i["score"] for i in interviews) / len(interviews)
    
    overall_score = (resume_score * 0.4 + skill_score * 0.3 + interview_score * 0.3)
    
    return {
        "overall_score": round(overall_score, 1),
        "resume_score": round(resume_score, 1),
        "skill_score": round(skill_score, 1),
        "interview_score": round(interview_score, 1),
        "breakdown": {
            "Resume Quality": resume_score,
            "Skill Completeness": skill_score,
            "Interview Performance": interview_score
        }
    }

@api_router.get("/analytics/progress")
async def get_progress(current_user: User = Depends(get_current_user)):
    applications = await db.applications.find(
        {"user_id": current_user.id},
        {"_id": 0}
    ).sort("applied_at", 1).to_list(100)
    
    progress_data = []
    for i, app in enumerate(applications):
        progress_data.append({
            "date": app["applied_at"],
            "score": app["readiness_score"]
        })
    
    return {"progress": progress_data}

@api_router.get("/analytics/skills")
async def get_skills_analysis(current_user: User = Depends(get_current_user)):
    companies = await db.companies.find({}, {"_id": 0}).to_list(100)
    
    all_required_skills = {}
    for company in companies:
        for skill in company.get("required_skills", []):
            all_required_skills[skill] = all_required_skills.get(skill, 0) + 1
    
    skill_analysis = []
    for skill, count in all_required_skills.items():
        current_level = 80 if skill in current_user.skills else 20
        skill_analysis.append({
            "skill": skill,
            "current_level": current_level,
            "target_level": 90,
            "demand": count
        })
    
    return {"skills": skill_analysis[:8]}

# ============= Mock Interview AI Routes =============
@api_router.get("/mock-interview/roles")
async def get_available_roles(current_user: User = Depends(get_current_user)):
    """Get list of available roles for mock interview"""
    if current_user.role != "student":
        raise HTTPException(status_code=403, detail="Only students can access mock interviews")
    
    roles = [
        {"id": "Software Engineer", "name": "Software Engineer", "description": "Technical coding and system design questions"},
        {"id": "Data Analyst", "name": "Data Analyst", "description": "SQL, statistics, and data analysis questions"},
        {"id": "Product Manager", "name": "Product Manager", "description": "Product strategy and prioritization questions"},
        {"id": "Frontend Developer", "name": "Frontend Developer", "description": "React, CSS, and web performance questions"},
        {"id": "Backend Developer", "name": "Backend Developer", "description": "API design, databases, and system architecture"},
    ]
    return {"roles": roles}

@api_router.post("/mock-interview/start")
async def start_mock_interview(
    target_role: str = Form(...),
    target_company: Optional[str] = Form(None),
    current_user: User = Depends(get_current_user)
):
    """Start a new mock interview session"""
    if current_user.role != "student":
        raise HTTPException(status_code=403, detail="Only students can start mock interviews")
    
    # Get questions for the role
    questions = get_interview_questions_for_role(target_role, target_company)
    
    session = MockInterviewSession(
        user_id=current_user.id,
        target_role=target_role,
        target_company=target_company,
        questions=questions,
        status="in_progress"
    )
    
    session_dict = session.model_dump()
    session_dict["created_at"] = session_dict["created_at"].isoformat()
    
    await db.mock_interviews.insert_one(session_dict)
    
    return {
        "session_id": session.id,
        "target_role": target_role,
        "target_company": target_company,
        "questions": questions,
        "total_questions": len(questions)
    }

@api_router.post("/mock-interview/{session_id}/upload-response")
async def upload_video_response(
    session_id: str,
    question_id: str = Form(...),
    response_latency_ms: int = Form(0),
    video: UploadFile = File(...),
    current_user: User = Depends(get_current_user)
):
    """Upload a video response for a question"""
    if current_user.role != "student":
        raise HTTPException(status_code=403, detail="Only students can submit responses")
    
    # Verify session exists and belongs to user
    session = await db.mock_interviews.find_one(
        {"id": session_id, "user_id": current_user.id},
        {"_id": 0}
    )
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found")
    
    if session["status"] == "completed":
        raise HTTPException(status_code=400, detail="Session already completed")
    
    # Save video file
    video_filename = f"{session_id}_{question_id}_{uuid.uuid4().hex[:8]}.webm"
    video_path = UPLOADS_DIR / video_filename
    
    async with aiofiles.open(video_path, 'wb') as f:
        content = await video.read()
        await f.write(content)
    
    # Extract audio and transcribe
    audio_path = await extract_audio_from_video(str(video_path))
    transcript = ""
    audio_duration_ms = 0
    
    if audio_path and os.path.exists(audio_path):
        transcript = await transcribe_audio(audio_path)
        # Get audio duration
        try:
            result = subprocess.run(
                ['ffprobe', '-v', 'error', '-show_entries', 'format=duration', 
                 '-of', 'default=noprint_wrappers=1:nokey=1', audio_path],
                capture_output=True, text=True
            )
            audio_duration_ms = int(float(result.stdout.strip()) * 1000)
        except:
            audio_duration_ms = 30000  # Default 30 seconds
        
        # Cleanup audio file
        try:
            os.remove(audio_path)
        except:
            pass
    
    # Store response
    response_data = {
        "question_id": question_id,
        "video_filename": video_filename,
        "transcript": transcript,
        "response_latency_ms": response_latency_ms,
        "audio_duration_ms": audio_duration_ms,
        "submitted_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.mock_interviews.update_one(
        {"id": session_id},
        {"$push": {"responses": response_data}}
    )
    
    return {
        "success": True,
        "question_id": question_id,
        "transcript": transcript,
        "audio_duration_ms": audio_duration_ms
    }

@api_router.post("/mock-interview/{session_id}/analyze")
async def analyze_mock_interview(
    session_id: str,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user)
):
    """Analyze all responses and generate gap classification"""
    if current_user.role != "student":
        raise HTTPException(status_code=403, detail="Only students can analyze interviews")
    
    session = await db.mock_interviews.find_one(
        {"id": session_id, "user_id": current_user.id},
        {"_id": 0}
    )
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found")
    
    if not session.get("responses"):
        raise HTTPException(status_code=400, detail="No responses to analyze")
    
    # Update status to analyzing
    await db.mock_interviews.update_one(
        {"id": session_id},
        {"$set": {"status": "analyzing"}}
    )
    
    # Process each response
    capability_scores = []
    performance_scores = []
    all_capability_analysis = []
    all_performance_analysis = []
    
    for response in session["responses"]:
        question = next(
            (q for q in session["questions"] if q["id"] == response["question_id"]), 
            None
        )
        if not question:
            continue
        
        transcript = response.get("transcript", "")
        
        # Analyze capability (AI-powered)
        cap_analysis = await analyze_capability_with_ai(
            transcript, question, session["target_role"]
        )
        capability_scores.append(cap_analysis["score"])
        all_capability_analysis.append({
            "question_id": response["question_id"],
            **cap_analysis
        })
        
        # Analyze performance (heuristic-based)
        perf_analysis = analyze_performance_heuristics(
            transcript,
            response.get("response_latency_ms", 0),
            response.get("audio_duration_ms", 30000)
        )
        performance_scores.append(perf_analysis["score"])
        all_performance_analysis.append({
            "question_id": response["question_id"],
            **perf_analysis
        })
    
    # Calculate aggregate scores
    avg_capability = sum(capability_scores) / len(capability_scores) if capability_scores else 50
    avg_performance = sum(performance_scores) / len(performance_scores) if performance_scores else 50
    
    # Aggregate capability analysis
    aggregate_capability = {
        "score": round(avg_capability, 1),
        "technical_correctness": round(sum(a["technical_correctness"] for a in all_capability_analysis) / len(all_capability_analysis), 1) if all_capability_analysis else 50,
        "concept_clarity": round(sum(a["concept_clarity"] for a in all_capability_analysis) / len(all_capability_analysis), 1) if all_capability_analysis else 50,
        "depth_of_explanation": round(sum(a["depth_of_explanation"] for a in all_capability_analysis) / len(all_capability_analysis), 1) if all_capability_analysis else 50,
        "domain_terminology": round(sum(a["domain_terminology"] for a in all_capability_analysis) / len(all_capability_analysis), 1) if all_capability_analysis else 50,
        "breakdown": {"per_question": all_capability_analysis},
        "strengths": list(set(s for a in all_capability_analysis for s in a.get("strengths", []))),
        "improvements": list(set(s for a in all_capability_analysis for s in a.get("improvements", [])))
    }
    
    # Aggregate performance analysis
    aggregate_performance = {
        "score": round(avg_performance, 1),
        "response_latency_score": round(sum(a["response_latency_score"] for a in all_performance_analysis) / len(all_performance_analysis), 1) if all_performance_analysis else 50,
        "speech_fluency_score": round(sum(a["speech_fluency_score"] for a in all_performance_analysis) / len(all_performance_analysis), 1) if all_performance_analysis else 50,
        "hesitation_score": round(sum(a["hesitation_score"] for a in all_performance_analysis) / len(all_performance_analysis), 1) if all_performance_analysis else 50,
        "filler_word_score": round(sum(a["filler_word_score"] for a in all_performance_analysis) / len(all_performance_analysis), 1) if all_performance_analysis else 50,
        "answer_structure_score": round(sum(a["answer_structure_score"] for a in all_performance_analysis) / len(all_performance_analysis), 1) if all_performance_analysis else 50,
        "breakdown": {"per_question": all_performance_analysis},
        "observations": list(set(o for a in all_performance_analysis for o in a.get("observations", [])))
    }
    
    # Classify gap
    gap_result = classify_gap(avg_capability, avg_performance)
    
    # Generate overall feedback
    overall_feedback = await generate_overall_feedback(
        aggregate_capability, aggregate_performance, gap_result, session["target_role"]
    )
    
    # Update session with results
    await db.mock_interviews.update_one(
        {"id": session_id},
        {
            "$set": {
                "capability_analysis": aggregate_capability,
                "performance_analysis": aggregate_performance,
                "gap_classification": gap_result,
                "overall_feedback": overall_feedback,
                "status": "completed",
                "completed_at": datetime.now(timezone.utc).isoformat()
            }
        }
    )
    
    return {
        "session_id": session_id,
        "capability_score": aggregate_capability["score"],
        "performance_score": aggregate_performance["score"],
        "gap_type": gap_result["gap_type"],
        "gap_explanation": gap_result["explanation"],
        "recommendations": gap_result["recommendations"],
        "overall_feedback": overall_feedback,
        "capability_analysis": aggregate_capability,
        "performance_analysis": aggregate_performance
    }

@api_router.get("/mock-interview/{session_id}")
async def get_mock_interview_session(
    session_id: str,
    current_user: User = Depends(get_current_user)
):
    """Get mock interview session details"""
    # Students can see their own, TPO and Company can see summaries
    session = await db.mock_interviews.find_one({"id": session_id}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    if current_user.role == "student" and session["user_id"] != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied")
    
    # For TPO/Company, strip raw video references
    if current_user.role in ["tpo", "company"]:
        for response in session.get("responses", []):
            response.pop("video_filename", None)
            response.pop("transcript", None)
    
    return session

@api_router.get("/mock-interview/history/me")
async def get_my_mock_interviews(current_user: User = Depends(get_current_user)):
    """Get user's mock interview history"""
    if current_user.role != "student":
        raise HTTPException(status_code=403, detail="Only students can view their interview history")
    
    sessions = await db.mock_interviews.find(
        {"user_id": current_user.id},
        {"_id": 0}
    ).sort("created_at", -1).to_list(20)
    
    # Return summary for list view
    summaries = []
    for s in sessions:
        summaries.append({
            "id": s["id"],
            "target_role": s["target_role"],
            "target_company": s.get("target_company"),
            "status": s["status"],
            "capability_score": s.get("capability_analysis", {}).get("score"),
            "performance_score": s.get("performance_analysis", {}).get("score"),
            "gap_type": s.get("gap_classification", {}).get("gap_type"),
            "created_at": s["created_at"],
            "completed_at": s.get("completed_at")
        })
    
    return {"interviews": summaries}

@api_router.get("/mock-interview/aggregated/summary")
async def get_aggregated_mock_interview_summary(current_user: User = Depends(get_current_user)):
    """Get aggregated mock interview data for TPO/Company dashboards"""
    if current_user.role not in ["tpo", "company"]:
        raise HTTPException(status_code=403, detail="Access denied")
    
    # Get all completed sessions
    sessions = await db.mock_interviews.find(
        {"status": "completed"},
        {"_id": 0}
    ).to_list(1000)
    
    if not sessions:
        return {
            "total_interviews": 0,
            "gap_distribution": {},
            "avg_capability_score": 0,
            "avg_performance_score": 0,
            "role_breakdown": {}
        }
    
    # Calculate aggregates
    gap_counts = {"confidence_gap": 0, "capability_risk": 0, "job_ready": 0, "needs_training": 0}
    role_stats = {}
    total_cap = 0
    total_perf = 0
    
    for s in sessions:
        gap_type = s.get("gap_classification", {}).get("gap_type", "unknown")
        if gap_type in gap_counts:
            gap_counts[gap_type] += 1
        
        cap_score = s.get("capability_analysis", {}).get("score", 0)
        perf_score = s.get("performance_analysis", {}).get("score", 0)
        total_cap += cap_score
        total_perf += perf_score
        
        role = s.get("target_role", "Unknown")
        if role not in role_stats:
            role_stats[role] = {"count": 0, "avg_cap": 0, "avg_perf": 0, "total_cap": 0, "total_perf": 0}
        role_stats[role]["count"] += 1
        role_stats[role]["total_cap"] += cap_score
        role_stats[role]["total_perf"] += perf_score
    
    # Calculate averages
    for role in role_stats:
        count = role_stats[role]["count"]
        role_stats[role]["avg_cap"] = round(role_stats[role]["total_cap"] / count, 1)
        role_stats[role]["avg_perf"] = round(role_stats[role]["total_perf"] / count, 1)
        del role_stats[role]["total_cap"]
        del role_stats[role]["total_perf"]
    
    return {
        "total_interviews": len(sessions),
        "gap_distribution": gap_counts,
        "avg_capability_score": round(total_cap / len(sessions), 1),
        "avg_performance_score": round(total_perf / len(sessions), 1),
        "role_breakdown": role_stats
    }

@api_router.post("/seed")
async def seed_data():
    existing = await db.companies.find_one({"name": "Google"}, {"_id": 0})
    if existing:
        return {"message": "Data already seeded"}
    
    companies_data = [
        {
            "id": "google-001",
            "name": "Google",
            "logo": "https://www.google.com/images/branding/googlelogo/2x/googlelogo_color_272x92dp.png",
            "roles": ["SDE", "SRE"],
            "dna": {"DSA": 45, "System Design": 30, "Projects": 15, "Communication": 10},
            "readiness_threshold": 75,
            "required_skills": ["Python", "Java", "DSA", "System Design", "Algorithms"],
            "description": "Leading tech company focused on search, cloud, and AI technologies.",
            "pre_drive_forms": [],
            "post_drive_feedback": [],
            "trust_index": 85
        },
        {
            "id": "amazon-001",
            "name": "Amazon",
            "logo": "https://upload.wikimedia.org/wikipedia/commons/a/a9/Amazon_logo.svg",
            "roles": ["SDE", "Data Engineer"],
            "dna": {"DSA": 40, "System Design": 35, "Projects": 20, "Leadership": 5},
            "readiness_threshold": 70,
            "required_skills": ["Java", "C++", "DSA", "System Design", "AWS"],
            "description": "E-commerce and cloud computing leader with global scale systems.",
            "pre_drive_forms": [],
            "post_drive_feedback": [],
            "trust_index": 88
        },
        {
            "id": "microsoft-001",
            "name": "Microsoft",
            "logo": "https://upload.wikimedia.org/wikipedia/commons/9/96/Microsoft_logo_%282012%29.svg",
            "roles": ["SDE", "Cloud Engineer"],
            "dna": {"DSA": 35, "System Design": 30, "Projects": 25, "Communication": 10},
            "readiness_threshold": 70,
            "required_skills": ["C#", "Python", "Azure", "DSA", ".NET"],
            "description": "Software and cloud services company with diverse product portfolio.",
            "pre_drive_forms": [],
            "post_drive_feedback": [],
            "trust_index": 82
        },
        {
            "id": "flipkart-001",
            "name": "Flipkart",
            "logo": "https://upload.wikimedia.org/wikipedia/en/7/7a/Flipkart_logo.svg",
            "roles": ["Full Stack Developer"],
            "dna": {"Full Stack Projects": 40, "DSA": 30, "Communication": 20, "GPA": 10},
            "readiness_threshold": 65,
            "required_skills": ["JavaScript", "React", "Node.js", "MongoDB", "DSA"],
            "description": "India's leading e-commerce platform with modern tech stack.",
            "pre_drive_forms": [],
            "post_drive_feedback": [],
            "trust_index": 75
        },
        {
            "id": "tcs-001",
            "name": "TCS",
            "logo": "https://upload.wikimedia.org/wikipedia/commons/b/b1/Tata_Consultancy_Services_Logo.svg",
            "roles": ["Associate Consultant"],
            "dna": {"Communication": 40, "Basic Coding": 30, "Aptitude": 20, "GPA": 10},
            "readiness_threshold": 60,
            "required_skills": ["Java", "SQL", "Communication", "Problem Solving"],
            "description": "Global IT services and consulting company.",
            "pre_drive_forms": [],
            "post_drive_feedback": [],
            "trust_index": 70
        },
        {
            "id": "startup-xyz",
            "name": "Startup XYZ",
            "logo": "https://via.placeholder.com/200x80/6366f1/ffffff?text=Startup+XYZ",
            "roles": ["Frontend Developer"],
            "dna": {"React Projects": 50, "UI/UX": 25, "Communication": 15, "DSA": 10},
            "readiness_threshold": 55,
            "required_skills": ["React", "JavaScript", "CSS", "HTML", "Tailwind"],
            "description": "Fast-growing startup building modern web applications.",
            "pre_drive_forms": [],
            "post_drive_feedback": [],
            "trust_index": 65
        }
    ]
    
    await db.companies.insert_many(companies_data)
    
    return {"message": "Seed data created successfully", "companies": len(companies_data)}

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
