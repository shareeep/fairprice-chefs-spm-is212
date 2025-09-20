// src/pages/login.tsx
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "../styles/login.css";
import { Link } from "react-router-dom";


export default function Login() {
  const [show, setShow] = useState(false);
  const navigate = useNavigate();
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigate("/board"); // fake login
  };

  return (
    <div className="login-root">
      {/* Top bar mockup */}
      <div className="topbar">
        <div className="avatar">🙂</div>
        <div className="hamburger" aria-hidden>
          <span />
          <span />
          <span />
        </div>
      </div>

      {/* Accent blob */}
      <div className="accent-blob" aria-hidden />

      <main className="content">
        {/* Left copy */}
        <section className="intro">
          <h1>Welcome to Jira 2</h1>
          <p>lorem ipsum text blah blah balhlorem</p>
          <p>ipsum text blah blah balhlorem</p>
          <p>ipsum text blah blah balhlorem</p>
          <p>ipsum text blah blah balh lorem</p>
          <p>ipsum text blah blah balh</p>
        </section>

        {/* Glass login card */}
        <section className="login-card">
          <h2>Login/ Register</h2>

          <form onSubmit={handleSubmit}>
            <label className="label" htmlFor="email">Email</label>
            <div className="input">
              <svg className="icon" viewBox="0 0 24 24"><path d="M4 4h16v16H4z" fill="none"/><path d="M20 8v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8l8 5 8-5zM18 6H6l6 4 6-4z" /></svg>
              <input id="email" type="email" placeholder="Email" required />
            </div>

            <label className="label" htmlFor="password">Password</label>
            <div className="input">
              <svg className="icon" viewBox="0 0 24 24"><path d="M6 10h12v10H6z"/><path d="M8 10V7a4 4 0 118 0v3" fill="none" stroke="currentColor" strokeWidth="2"/></svg>
              <input
                id="password"
                type={show ? "text" : "password"}
                placeholder="Password"
                required
              />
              <button
                type="button"
                className="icon-btn"
                aria-label={show ? "Hide password" : "Show password"}
                onClick={() => setShow((s) => !s)}
              >
                {show ? "🙈" : "👁️"}
              </button>
            </div>

            <div className="right">
              <a className="link" href="#">Forgot Password?</a>
            </div>

            <button type="submit" className="primary">Continue</button>
          </form>

          <div className="divider">
            <span>Login with Connected Accounts</span>
          </div>

          <div className="socials">
            <button aria-label="Login with Facebook" className="social">
              {/* Facebook logo */}
              <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                <path d="M22.675 0h-21.35C.597 0 0 .597 0 1.326v21.348C0 23.403.597 24 1.326 
                24h11.495v-9.294H9.691v-3.622h3.13V8.413c0-3.1 1.894-4.788 
                4.659-4.788 1.325 0 2.464.099 2.797.143v3.24l-1.92.001c-1.505 
                0-1.796.715-1.796 1.764v2.312h3.587l-.467 
                3.622h-3.12V24h6.116C23.403 24 24 23.403 
                24 22.674V1.326C24 .597 23.403 0 22.675 0z"/>
              </svg>
            </button>

            <button aria-label="Login with Google" className="social">
              {/* Google logo */}
              <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24">
                <path fill="#EA4335" d="M12 11.5v3.6h5.1c-.2 1.1-.9 2.6-2.4 
                3.6l3.7 2.9c2.2-2.1 3.4-5.2 3.4-8.9 
                0-.8-.1-1.6-.3-2.3H12z"/>
                <path fill="#34A853" d="M6.6 14.3l-.9.7-3 2.3C4.5 20.9 8 
                23 12 23c3.2 0 5.9-1.1 7.9-3.1l-3.7-2.9c-1 
                .7-2.3 1.1-4.2 1.1-3.2 0-5.9-2.2-6.8-5.1z"/>
                <path fill="#4A90E2" d="M3.7 7.6C2.9 9.2 2.5 11 2.5 
                12.9s.4 3.7 1.2 5.3l3-2.3c-.4-1-.7-2.1-.7-3.3s.3-2.3.7-3.3l-3-2.3z"/>
                <path fill="#FBBC05" d="M12 5.1c1.7 0 3.1.6 4.3 1.7l3.2-3.2C17.9 
                1.6 15.2.5 12 .5 8  .5 4.5 2.6 2.5 5.7l3 
                2.3c.9-2.9 3.6-4.9 6.5-4.9z"/>
              </svg>
            </button>

            <button aria-label="Login with LinkedIn" className="social">
              {/* LinkedIn logo */}
              <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                <path d="M19 0h-14C2.239 0 0 2.239 
                0 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 
                5-5V5c0-2.761-2.238-5-5-5zM7 20H4V9h3v11zM5.5 
                7.7c-.966 0-1.75-.79-1.75-1.75S4.534 
                4.2 5.5 4.2c.963 0 1.75.784 
                1.75 1.75s-.787 1.75-1.75 1.75zM20 
                20h-3v-5.6c0-1.338-.027-3.061-1.865-3.061-1.867 
                0-2.154 1.459-2.154 2.964V20h-3V9h2.879v1.507h.041c.401-.761 
                1.379-1.563 2.84-1.563 3.04 0 3.599 2.002 
                3.599 4.604V20z"/>
              </svg>
            </button>
          </div>

          <div className="alt-link">
            <span>Skip login? </span>
            <Link to="/board">Go to Task Board →</Link>
          </div>
        </section>
      </main>
    </div>
  );
}
