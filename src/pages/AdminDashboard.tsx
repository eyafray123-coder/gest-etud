
import "./AdminDashboard.css";
import { useState } from "react";
import Etudiants from "./Etudiants";
import Enseignants from "./Enseignants";
import Matieres from "./Matieres";
import Notes from "./Notes";
interface AdminDashboardProps {
  onLogout: () => void;
}

function AdminDashboard({ onLogout }: AdminDashboardProps) {
  const [activePage, setActivePage] = useState("dashboard");

  function renderPage() {
    switch (activePage) {
      case "etudiants":
        return <Etudiants />;
      case "enseignants":
        return <Enseignants />;
      case "matieres":
        return <Matieres />;
      case "notes":
        return <Notes />;
      default:
        return (
          <>
            <header className="admin-header">
              <div>
                <h1>Tableau de bord</h1>
                <p>Bienvenue dans votre espace administrateur</p>
              </div>
              <div className="admin-profile">👨‍💼 Administrateur</div>
            </header>

            <section className="statistics">
              <div className="stat-card">
                <h3>👨‍🎓 Étudiants</h3>
                <p className="stat-number">0</p>
                <span>Nombre total d'étudiants</span>
              </div>
              <div className="stat-card">
                <h3>👨‍🏫 Enseignants</h3>
                <p className="stat-number">0</p>
                <span>Nombre total d'enseignants</span>
              </div>
              <div className="stat-card">
                <h3>📚 Matières</h3>
                <p className="stat-number">0</p>
                <span>Nombre total de matières</span>
              </div>
            </section>

            <section className="quick-actions">
              <h2>Gestion académique</h2>
              <p>Gérez facilement les informations de votre établissement.</p>
              <div className="action-buttons">
                <button onClick={() => setActivePage("etudiants")}>+ Ajouter un étudiant</button>
                <button onClick={() => setActivePage("enseignants")}>+ Ajouter un enseignant</button>
                <button onClick={() => setActivePage("matieres")}>+ Ajouter une matière</button>
              </div>
            </section>

            <section className="recent-activity">
              <h2>Activités récentes</h2>
              <div className="activity-item">
                <span>📌</span>
                <p>Aucune activité récente.</p>
              </div>
            </section>
          </>
        );
    }
  }

  return (
    <div className="admin-dashboard">

      {/* Sidebar */}
      <aside className="sidebar">

        <h2>🎓 Gestion Académique</h2>

        <nav>
          <button type="button" onClick={() => setActivePage("dashboard")}>📊 Tableau de bord</button>
          <button type="button" onClick={() => setActivePage("etudiants")}>👨‍🎓 Étudiants</button>
          <button type="button" onClick={() => setActivePage("enseignants")}>👨‍🏫 Enseignants</button>
          <button type="button" onClick={() => setActivePage("matieres")}>📚 Matières</button>
          <button type="button" onClick={() => setActivePage("notes")}>📝 Notes</button>
        </nav>

        <button
          className="logout-button"
          onClick={onLogout}
        >
          🚪 Déconnexion
        </button>

      </aside>

      {/* Main content */}
      <main className="admin-main" id="dashboard">
        {renderPage()}
      </main>
    </div>
  );
}

export default AdminDashboard;
