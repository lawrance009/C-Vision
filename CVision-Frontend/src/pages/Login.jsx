import { Link, useLocation, useNavigate } from "react-router-dom";
import EmailCodeAuth from "./EmailCodeAuth";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const next = location.state?.from || "/dashboard";

  return (
    <EmailCodeAuth
      purpose="login"
      title="Log in to CVision"
      subtitle="Pick up where you left off."
      googleLabel="Continue with Google"
      onSuccess={() => navigate(next, { replace: true })}
      footer={
        <>
          New to CVision? <Link to="/signup">Create an account</Link>
        </>
      }
    />
  );
}
