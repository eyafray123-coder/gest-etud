import { useEffect, useState, type FormEvent } from "react";
import RoleCard from "./components/RoleCard";
import AdminDashboard from "./pages/AdminDashboard";
import { authAPI, type AuthenticatedUser, type UserRole } from "./services/api";
import "./App.css";

const roleLabels: Record<UserRole, string> = {
  admin: "Administrateur",
  teacher: "Enseignant",
  student: "Étudiant",
};

function App() {
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    authAPI.current()
      .then((currentUser) => {
        if (active) setUser(currentUser);
      })
      .catch((err: unknown) => {
        console.error("Impossible de vérifier la session :", err);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedRole) return;

    setError("");
    setLoading(true);
    try {
      const authenticatedUser = await authAPI.login(
        email.trim(),
        password,
        selectedRole
      );
      setUser(authenticatedUser);
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connexion impossible.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    try {
      await authAPI.logout();
      setUser(null);
      setSelectedRole(null);
      setEmail("");
      setPassword("");
      setError("");
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "La déconnexion a échoué.");
    }
  }

  if (user?.role === "admin") {
    return <AdminDashboard onLogout={handleLogout} />;
  }

  if (user) {
    return (
      <div className="login-page">
        <div className="login-card">
          <h1>Connexion réussie</h1>
          <p>
            Bonjour {user.email}. L’espace {roleLabels[user.role]} n’est pas encore
            disponible.
          </p>
          <button type="button" onClick={handleLogout}>Se déconnecter</button>
        </div>
      </div>
    );
  }

  if (selectedRole) {
    return (
      <div className="login-page">
        <div className="login-card">
          <h1>Connexion</h1>
          <p>Espace {roleLabels[selectedRole]}</p>

          <form onSubmit={handleLogin}>
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              placeholder="Entrez votre email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="username"
              required
            />

            <label htmlFor="login-password">Mot de passe</label>
            <input
              id="login-password"
              type="password"
              placeholder="Entrez votre mot de passe"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
            />

            {error && <p className="error-message" role="alert">{error}</p>}
            <button type="submit" disabled={loading}>
              {loading ? "Connexion..." : "Se connecter"}
            </button>
          </form>

          <button
            className="back-button"
            type="button"
            onClick={() => {
              setSelectedRole(null);
              setEmail("");
              setPassword("");
              setError("");
            }}
          >
            Retour
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="home-page">
      <header className="header">
        <h1>Gestion Académique</h1>
        <p>Application de gestion des étudiants et des notes</p>
      </header>

      <main>
        <h2 className="section-title">Choisissez votre espace</h2>
        <div className="roles-container">
          <RoleCard
            title="Administrateur"
            description="Gérer les étudiants, les enseignants et les matières."
            icon="👨‍💼"
            onClick={() => setSelectedRole("admin")}
          />
          <RoleCard
            title="Enseignant"
            description="Gérer les notes et consulter les résultats des étudiants."
            icon="👨‍🏫"
            onClick={() => setSelectedRole("teacher")}
          />
          <RoleCard
            title="Étudiant"
            description="Consulter vos notes, vos moyennes et vos résultats."
            icon="🎓"
            onClick={() => setSelectedRole("student")}
          />
        </div>
      </main>
    </div>
  );
}

export default App;
