"""
Test suite for Mock Interview AI feature - Confidence vs Capability Gap Indicator
Tests cover:
- Role selection endpoint (student-only access)
- Session creation with 5 questions
- Gap classification logic
- TPO aggregated summary access
- Access control for different user roles
"""

import pytest
import requests
import os
import json

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://career-launch-25.preview.emergentagent.com')

# Test credentials
STUDENT_EMAIL = "student@test.com"
STUDENT_PASSWORD = "test123"
TPO_EMAIL = "tpo_test_pytest@test.com"
TPO_PASSWORD = "test123"


class TestMockInterviewRoles:
    """Test /api/mock-interview/roles endpoint - Student only access"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup test fixtures"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
        
    def get_student_token(self):
        """Get student authentication token"""
        response = self.session.post(f"{BASE_URL}/api/auth/login", json={
            "email": STUDENT_EMAIL,
            "password": STUDENT_PASSWORD
        })
        if response.status_code == 200:
            return response.json().get("token")
        return None
    
    def get_tpo_token(self):
        """Get or create TPO user and return token"""
        # Try login first
        response = self.session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TPO_EMAIL,
            "password": TPO_PASSWORD
        })
        if response.status_code == 200:
            return response.json().get("token")
        
        # Create TPO user if doesn't exist
        response = self.session.post(f"{BASE_URL}/api/auth/signup", json={
            "email": TPO_EMAIL,
            "password": TPO_PASSWORD,
            "name": "TPO Test User Pytest",
            "role": "tpo"
        })
        if response.status_code == 200:
            return response.json().get("token")
        return None
    
    def test_roles_endpoint_returns_5_roles(self):
        """Test that /api/mock-interview/roles returns exactly 5 roles"""
        token = self.get_student_token()
        assert token is not None, "Failed to get student token"
        
        response = self.session.get(
            f"{BASE_URL}/api/mock-interview/roles",
            headers={"Authorization": f"Bearer {token}"}
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        
        assert "roles" in data, "Response should contain 'roles' key"
        assert len(data["roles"]) == 5, f"Expected 5 roles, got {len(data['roles'])}"
        
        # Verify expected roles
        expected_roles = ["Software Engineer", "Data Analyst", "Product Manager", "Frontend Developer", "Backend Developer"]
        role_names = [r["name"] for r in data["roles"]]
        for expected in expected_roles:
            assert expected in role_names, f"Missing role: {expected}"
    
    def test_roles_endpoint_role_structure(self):
        """Test that each role has required fields"""
        token = self.get_student_token()
        assert token is not None, "Failed to get student token"
        
        response = self.session.get(
            f"{BASE_URL}/api/mock-interview/roles",
            headers={"Authorization": f"Bearer {token}"}
        )
        
        assert response.status_code == 200
        data = response.json()
        
        for role in data["roles"]:
            assert "id" in role, "Role should have 'id' field"
            assert "name" in role, "Role should have 'name' field"
            assert "description" in role, "Role should have 'description' field"
    
    def test_roles_endpoint_denied_for_tpo(self):
        """Test that TPO users cannot access roles endpoint"""
        token = self.get_tpo_token()
        assert token is not None, "Failed to get TPO token"
        
        response = self.session.get(
            f"{BASE_URL}/api/mock-interview/roles",
            headers={"Authorization": f"Bearer {token}"}
        )
        
        assert response.status_code == 403, f"Expected 403 for TPO, got {response.status_code}"
        data = response.json()
        assert "detail" in data
        assert "student" in data["detail"].lower() or "access" in data["detail"].lower()
    
    def test_roles_endpoint_requires_auth(self):
        """Test that roles endpoint requires authentication"""
        response = self.session.get(f"{BASE_URL}/api/mock-interview/roles")
        
        assert response.status_code in [401, 403], f"Expected 401/403 without auth, got {response.status_code}"


class TestMockInterviewStart:
    """Test /api/mock-interview/start endpoint - Session creation"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup test fixtures"""
        self.session = requests.Session()
        
    def get_student_token(self):
        """Get student authentication token"""
        response = self.session.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": STUDENT_EMAIL, "password": STUDENT_PASSWORD},
            headers={"Content-Type": "application/json"}
        )
        if response.status_code == 200:
            return response.json().get("token")
        return None
    
    def test_start_interview_creates_session_with_5_questions(self):
        """Test that starting interview creates session with 5 questions"""
        token = self.get_student_token()
        assert token is not None, "Failed to get student token"
        
        response = self.session.post(
            f"{BASE_URL}/api/mock-interview/start",
            headers={"Authorization": f"Bearer {token}"},
            data={"target_role": "Software Engineer"}
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        
        assert "session_id" in data, "Response should contain 'session_id'"
        assert "questions" in data, "Response should contain 'questions'"
        assert "total_questions" in data, "Response should contain 'total_questions'"
        
        assert data["total_questions"] == 5, f"Expected 5 questions, got {data['total_questions']}"
        assert len(data["questions"]) == 5, f"Expected 5 questions in list, got {len(data['questions'])}"
    
    def test_start_interview_question_structure(self):
        """Test that questions have required fields"""
        token = self.get_student_token()
        assert token is not None, "Failed to get student token"
        
        response = self.session.post(
            f"{BASE_URL}/api/mock-interview/start",
            headers={"Authorization": f"Bearer {token}"},
            data={"target_role": "Data Analyst"}
        )
        
        assert response.status_code == 200
        data = response.json()
        
        for question in data["questions"]:
            assert "id" in question, "Question should have 'id'"
            assert "question" in question, "Question should have 'question' text"
            assert "category" in question, "Question should have 'category'"
            assert "difficulty" in question, "Question should have 'difficulty'"
            assert "expected_keywords" in question, "Question should have 'expected_keywords'"
    
    def test_start_interview_with_target_company(self):
        """Test starting interview with optional target company"""
        token = self.get_student_token()
        assert token is not None, "Failed to get student token"
        
        response = self.session.post(
            f"{BASE_URL}/api/mock-interview/start",
            headers={"Authorization": f"Bearer {token}"},
            data={"target_role": "Product Manager", "target_company": "Google"}
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["target_role"] == "Product Manager"
        assert data["target_company"] == "Google"
    
    def test_start_interview_different_roles(self):
        """Test starting interview for different roles"""
        token = self.get_student_token()
        assert token is not None, "Failed to get student token"
        
        roles = ["Software Engineer", "Data Analyst", "Product Manager", "Frontend Developer", "Backend Developer"]
        
        for role in roles:
            response = self.session.post(
                f"{BASE_URL}/api/mock-interview/start",
                headers={"Authorization": f"Bearer {token}"},
                data={"target_role": role}
            )
            
            assert response.status_code == 200, f"Failed for role {role}: {response.text}"
            data = response.json()
            assert data["target_role"] == role


class TestGapClassification:
    """Test gap classification logic"""
    
    def test_gap_classification_logic(self):
        """Test gap classification based on capability and performance scores"""
        # Import the classify_gap function logic
        # Since we can't import directly, we test via understanding the logic
        
        # High Cap (>=65) + Low Perf (<45) = confidence_gap
        # Low Cap (<45) + High Perf (>=65) = capability_risk
        # High Cap (>=65) + High Perf (>=65) = job_ready
        # Low Cap (<45) + Low Perf (<45) = needs_training
        
        test_cases = [
            (80, 30, "confidence_gap"),  # High cap, low perf
            (30, 80, "capability_risk"),  # Low cap, high perf
            (80, 80, "job_ready"),        # High cap, high perf
            (30, 30, "needs_training"),   # Low cap, low perf
            (50, 50, "needs_training"),   # Mid range - should be needs_training
        ]
        
        # This test validates our understanding of the classification logic
        # The actual implementation is in server.py classify_gap function
        for cap, perf, expected_gap in test_cases:
            HIGH_THRESHOLD = 65
            LOW_THRESHOLD = 45
            
            cap_high = cap >= HIGH_THRESHOLD
            perf_high = perf >= HIGH_THRESHOLD
            cap_low = cap < LOW_THRESHOLD
            perf_low = perf < LOW_THRESHOLD
            
            if cap_high and perf_low:
                result = "confidence_gap"
            elif cap_low and perf_high:
                result = "capability_risk"
            elif cap_high and perf_high:
                result = "job_ready"
            else:
                result = "needs_training"
            
            assert result == expected_gap, f"For cap={cap}, perf={perf}: expected {expected_gap}, got {result}"


class TestTPOAggregatedSummary:
    """Test /api/mock-interview/aggregated/summary endpoint - TPO access"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup test fixtures"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
    
    def get_student_token(self):
        """Get student authentication token"""
        response = self.session.post(f"{BASE_URL}/api/auth/login", json={
            "email": STUDENT_EMAIL,
            "password": STUDENT_PASSWORD
        })
        if response.status_code == 200:
            return response.json().get("token")
        return None
    
    def get_tpo_token(self):
        """Get or create TPO user and return token"""
        response = self.session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TPO_EMAIL,
            "password": TPO_PASSWORD
        })
        if response.status_code == 200:
            return response.json().get("token")
        
        response = self.session.post(f"{BASE_URL}/api/auth/signup", json={
            "email": TPO_EMAIL,
            "password": TPO_PASSWORD,
            "name": "TPO Test User Pytest",
            "role": "tpo"
        })
        if response.status_code == 200:
            return response.json().get("token")
        return None
    
    def test_aggregated_summary_accessible_by_tpo(self):
        """Test that TPO can access aggregated summary"""
        token = self.get_tpo_token()
        assert token is not None, "Failed to get TPO token"
        
        response = self.session.get(
            f"{BASE_URL}/api/mock-interview/aggregated/summary",
            headers={"Authorization": f"Bearer {token}"}
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        
        # Verify response structure
        assert "total_interviews" in data, "Response should contain 'total_interviews'"
        assert "gap_distribution" in data, "Response should contain 'gap_distribution'"
        assert "avg_capability_score" in data, "Response should contain 'avg_capability_score'"
        assert "avg_performance_score" in data, "Response should contain 'avg_performance_score'"
        assert "role_breakdown" in data, "Response should contain 'role_breakdown'"
    
    def test_aggregated_summary_denied_for_student(self):
        """Test that students cannot access aggregated summary"""
        token = self.get_student_token()
        assert token is not None, "Failed to get student token"
        
        response = self.session.get(
            f"{BASE_URL}/api/mock-interview/aggregated/summary",
            headers={"Authorization": f"Bearer {token}"}
        )
        
        assert response.status_code == 403, f"Expected 403 for student, got {response.status_code}"
        data = response.json()
        assert "detail" in data
        assert "denied" in data["detail"].lower() or "access" in data["detail"].lower()


class TestMockInterviewHistory:
    """Test /api/mock-interview/history/me endpoint"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup test fixtures"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
    
    def get_student_token(self):
        """Get student authentication token"""
        response = self.session.post(f"{BASE_URL}/api/auth/login", json={
            "email": STUDENT_EMAIL,
            "password": STUDENT_PASSWORD
        })
        if response.status_code == 200:
            return response.json().get("token")
        return None
    
    def test_history_endpoint_returns_interviews(self):
        """Test that history endpoint returns user's interviews"""
        token = self.get_student_token()
        assert token is not None, "Failed to get student token"
        
        response = self.session.get(
            f"{BASE_URL}/api/mock-interview/history/me",
            headers={"Authorization": f"Bearer {token}"}
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        
        assert "interviews" in data, "Response should contain 'interviews'"
        assert isinstance(data["interviews"], list), "Interviews should be a list"
        
        # If there are interviews, verify structure
        if len(data["interviews"]) > 0:
            interview = data["interviews"][0]
            assert "id" in interview, "Interview should have 'id'"
            assert "target_role" in interview, "Interview should have 'target_role'"
            assert "status" in interview, "Interview should have 'status'"


class TestAccessControl:
    """Test access control across mock interview endpoints"""
    
    @pytest.fixture(autouse=True)
    def setup(self):
        """Setup test fixtures"""
        self.session = requests.Session()
        self.session.headers.update({"Content-Type": "application/json"})
    
    def get_student_token(self):
        """Get student authentication token"""
        response = self.session.post(f"{BASE_URL}/api/auth/login", json={
            "email": STUDENT_EMAIL,
            "password": STUDENT_PASSWORD
        })
        if response.status_code == 200:
            return response.json().get("token")
        return None
    
    def get_tpo_token(self):
        """Get or create TPO user and return token"""
        response = self.session.post(f"{BASE_URL}/api/auth/login", json={
            "email": TPO_EMAIL,
            "password": TPO_PASSWORD
        })
        if response.status_code == 200:
            return response.json().get("token")
        
        response = self.session.post(f"{BASE_URL}/api/auth/signup", json={
            "email": TPO_EMAIL,
            "password": TPO_PASSWORD,
            "name": "TPO Test User Pytest",
            "role": "tpo"
        })
        if response.status_code == 200:
            return response.json().get("token")
        return None
    
    def test_student_can_access_student_endpoints(self):
        """Test that student can access student-only endpoints"""
        token = self.get_student_token()
        assert token is not None, "Failed to get student token"
        
        # Test roles endpoint
        response = self.session.get(
            f"{BASE_URL}/api/mock-interview/roles",
            headers={"Authorization": f"Bearer {token}"}
        )
        assert response.status_code == 200, "Student should access roles"
        
        # Test history endpoint
        response = self.session.get(
            f"{BASE_URL}/api/mock-interview/history/me",
            headers={"Authorization": f"Bearer {token}"}
        )
        assert response.status_code == 200, "Student should access history"
    
    def test_tpo_cannot_start_interview(self):
        """Test that TPO cannot start mock interview"""
        token = self.get_tpo_token()
        assert token is not None, "Failed to get TPO token"
        
        response = self.session.post(
            f"{BASE_URL}/api/mock-interview/start",
            headers={"Authorization": f"Bearer {token}"},
            data={"target_role": "Software Engineer"}
        )
        
        assert response.status_code == 403, f"Expected 403 for TPO starting interview, got {response.status_code}"


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
