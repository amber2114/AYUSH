import { Link } from "react-router-dom";
import { ArrowRight, Target, Brain, TrendingUp, Award } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Landing() {
  return (
    <div className="min-h-screen bg-[#030014] text-white overflow-hidden">
      {/* Navbar */}
      <nav className="fixed top-0 w-full z-50 border-b border-white/10 bg-black/20 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-2">
              <Target className="w-8 h-8 text-[#00F0FF]" />
              <span className="text-2xl font-bold font-heading">Selectra</span>
            </div>
            <div className="flex items-center space-x-4">
              <Link to="/login">
                <Button variant="ghost" className="text-white hover:bg-white/10" data-testid="nav-login-btn">
                  Login
                </Button>
              </Link>
              <Link to="/signup">
                <Button 
                  className="rounded-full bg-gradient-to-r from-[#00F0FF] to-[#FF0080] text-black font-semibold hover:opacity-90 transition-opacity"
                  data-testid="nav-signup-btn"
                >
                  Get Started
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4 relative">
        <div className="absolute inset-0 bg-gradient-to-b from-[#7000FF]/20 via-transparent to-transparent" />
        <div className="max-w-7xl mx-auto text-center relative z-10">
          <div className="inline-block mb-6">
            <span className="px-4 py-2 rounded-full border border-[#00F0FF]/30 bg-[#00F0FF]/10 text-[#00F0FF] text-sm font-medium">
              AI-Powered Placement Preparation
            </span>
          </div>
          <h1 className="text-5xl md:text-7xl font-bold font-heading tracking-tight mb-6">
            Crack Your Dream Job with
            <span className="block mt-2 bg-clip-text text-transparent bg-gradient-to-r from-[#00F0FF] to-[#FF0080]">
              AI-Reverse Engineered Roadmaps
            </span>
          </h1>
          <p className="text-lg md:text-xl text-gray-300 mb-10 max-w-3xl mx-auto leading-relaxed">
            Selectra analyzes company hiring patterns, screens your resume intelligently, 
            and provides transparent feedback to help you land your dream placement.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/signup">
              <Button 
                size="lg"
                className="rounded-full bg-gradient-to-r from-[#00F0FF] to-[#FF0080] text-black font-semibold text-lg px-8 py-6 hover:opacity-90 transition-opacity shadow-[0_0_30px_rgba(0,240,255,0.3)]"
                data-testid="hero-get-started-btn"
              >
                Get Started Free <ArrowRight className="ml-2" />
              </Button>
            </Link>
            <Button 
              size="lg"
              variant="outline"
              className="rounded-full border-white/20 text-white hover:bg-white/10 text-lg px-8 py-6"
              data-testid="hero-learn-more-btn"
            >
              Learn More
            </Button>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-24 px-4">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-4xl md:text-5xl font-bold font-heading text-center mb-16">
            Why Choose <span className="gradient-text">Selectra</span>?
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="glass-card p-8 hover:-translate-y-1 transition-transform duration-300" data-testid="feature-company-dna">
              <div className="w-14 h-14 rounded-full bg-gradient-to-r from-[#7000FF] to-[#FF0080] flex items-center justify-center mb-6">
                <Brain className="w-7 h-7 text-white" />
              </div>
              <h3 className="text-2xl font-semibold mb-4">Company DNA Analysis</h3>
              <p className="text-gray-300 leading-relaxed">
                Reverse-engineer company hiring patterns. Know exactly what skills and qualities each company values most.
              </p>
            </div>
            <div className="glass-card p-8 hover:-translate-y-1 transition-transform duration-300" data-testid="feature-smart-screening">
              <div className="w-14 h-14 rounded-full bg-gradient-to-r from-[#00F0FF] to-[#7000FF] flex items-center justify-center mb-6">
                <Target className="w-7 h-7 text-black" />
              </div>
              <h3 className="text-2xl font-semibold mb-4">Smart Resume Screening</h3>
              <p className="text-gray-300 leading-relaxed">
                AI-powered resume analysis with transparent feedback. Know your match score before you apply.
              </p>
            </div>
            <div className="glass-card p-8 hover:-translate-y-1 transition-transform duration-300" data-testid="feature-personalized-roadmap">
              <div className="w-14 h-14 rounded-full bg-gradient-to-r from-[#FF0080] to-[#00F0FF] flex items-center justify-center mb-6">
                <TrendingUp className="w-7 h-7 text-black" />
              </div>
              <h3 className="text-2xl font-semibold mb-4">Personalized Roadmaps</h3>
              <p className="text-gray-300 leading-relaxed">
                Get week-by-week preparation plans tailored to your target company and current skill level.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-20 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="glass-card p-12">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center">
              <div>
                <div className="text-5xl font-bold gradient-text mb-2">75%</div>
                <p className="text-gray-300">Success Rate</p>
              </div>
              <div>
                <div className="text-5xl font-bold gradient-text mb-2">50+</div>
                <p className="text-gray-300">Top Companies</p>
              </div>
              <div>
                <div className="text-5xl font-bold gradient-text mb-2">10K+</div>
                <p className="text-gray-300">Students Placed</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <Award className="w-16 h-16 text-[#00F0FF] mx-auto mb-6" />
          <h2 className="text-4xl md:text-5xl font-bold font-heading mb-6">
            Ready to Land Your Dream Job?
          </h2>
          <p className="text-xl text-gray-300 mb-10">
            Join thousands of students who are preparing smarter, not harder.
          </p>
          <Link to="/signup">
            <Button 
              size="lg"
              className="rounded-full bg-gradient-to-r from-[#00F0FF] to-[#FF0080] text-black font-semibold text-lg px-10 py-6 hover:opacity-90 transition-opacity shadow-[0_0_30px_rgba(0,240,255,0.3)]"
              data-testid="cta-get-started-btn"
            >
              Start Your Journey <ArrowRight className="ml-2" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 py-8 px-4">
        <div className="max-w-7xl mx-auto text-center text-gray-400">
          <p>&copy; 2025 Selectra. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}