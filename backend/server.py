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
