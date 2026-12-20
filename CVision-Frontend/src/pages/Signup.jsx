import { Link, useNavigate } from "react-router-dom";
import EmailCodeAuth from "./EmailCodeAuth";

export default function Signup() {
  const navigate = useNavigate();

  return (
    <EmailCodeAuth
      purpose="signup"
      title="Create your account"
      subtitle="Check your CV against real jobs and keep every version in one place."
      googleLabel="Sign up with Google"
      onSuccess={() => navigate("/dashboard", { replace: true })}
      footer={
        <>
          Already have an account? <Link to="/login">Log in</Link>
        </>
      }
    />
  );
}
