import { useEffect, useState, type FormEvent } from "react";
import { etudiantsAPI, type Etudiant } from "../services/api";
import "./Management.css";

const emptyForm = {
  nom: "",
  prenom: "",
  email: "",
  classe: "",
};

export default function Etudiants() {
  const [etudiants, setEtudiants] = useState<Etudiant[]>([]);
  const [formData, setFormData] = useState(emptyForm);
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function loadEtudiants() {
    try {
      setLoading(true);
      setError("");
      const data = await etudiantsAPI.getAll();
      setEtudiants(data);
    } catch (err) {
      console.error(err);
      setError("Impossible de charger les étudiants.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void Promise.resolve().then(loadEtudiants);
  }, []);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const { name, value } = e.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
  }

  function openAddForm() {
    setEditingId(null);
    setFormData(emptyForm);
    setError("");
    setShowForm(true);
  }

  function openEditForm(etudiant: Etudiant) {
    setEditingId(etudiant.id);
    setFormData({
      nom: etudiant.nom,
      prenom: etudiant.prenom,
      email: etudiant.email,
      classe: etudiant.classe,
    });
    setError("");
    setShowForm(true);
  }

  function resetForm() {
    setEditingId(null);
    setFormData(emptyForm);
    setShowForm(false);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (
      !formData.nom.trim() ||
      !formData.prenom.trim() ||
      !formData.email.trim() ||
      !formData.classe.trim()
    ) {
      setError("Tous les champs sont obligatoires.");
      return;
    }

    const payload = {
      nom: formData.nom.trim(),
      prenom: formData.prenom.trim(),
      email: formData.email.trim(),
      classe: formData.classe.trim(),
    };

    try {
      setLoading(true);

      if (editingId !== null) {
        await etudiantsAPI.update({ id: editingId, ...payload });
        alert("Étudiant modifié avec succès !");
      } else {
        await etudiantsAPI.add(payload);
        alert("Étudiant ajouté avec succès !");
      }

      resetForm();
      await loadEtudiants();
    } catch (err) {
      console.error("Erreur SOAP étudiant :", err);
      setError("L'enregistrement de l'étudiant a échoué.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: number) {
    if (!window.confirm("Voulez-vous vraiment supprimer cet étudiant ?")) return;

    try {
      setLoading(true);
      await etudiantsAPI.delete(id);
      await loadEtudiants();
      alert("Étudiant supprimé avec succès !");
    } catch (err) {
      console.error(err);
      setError("La suppression a échoué.");
    } finally {
      setLoading(false);
    }
  }

  const value = search.toLowerCase();
  const filteredEtudiants = etudiants.filter((etudiant) =>
    [etudiant.nom, etudiant.prenom, etudiant.email, etudiant.classe]
      .join(" ")
      .toLowerCase()
      .includes(value)
  );

  return (
    <section className="management-page">
      <div className="management-header">
        <div>
          <h2>Gestion des étudiants</h2>
          <p>Ajouter, modifier et gérer les étudiants.</p>
        </div>
        <button className="primary-btn" type="button" onClick={openAddForm}>
          + Ajouter un étudiant
        </button>
      </div>

      {error && <p className="error-message">{error}</p>}

      {showForm && (
        <form className="management-form" onSubmit={handleSubmit}>
          <h3>
            {editingId !== null ? "Modifier l'étudiant" : "Ajouter un étudiant"}
          </h3>

          <div className="form-grid">
            <input name="nom" placeholder="Nom" value={formData.nom}
              onChange={handleChange} required />
            <input name="prenom" placeholder="Prénom" value={formData.prenom}
              onChange={handleChange} required />
            <input name="email" type="email" placeholder="Email"
              value={formData.email} onChange={handleChange} required />
            <input name="classe" placeholder="Exemple : GLSI2"
              value={formData.classe} onChange={handleChange} required />
          </div>

          <div className="form-actions">
            <button className="primary-btn" type="submit" disabled={loading}>
              {loading
                ? "Enregistrement..."
                : editingId !== null
                  ? "Enregistrer les modifications"
                  : "Ajouter"}
            </button>
            <button className="secondary-btn" type="button" onClick={resetForm}>
              Annuler
            </button>
          </div>
        </form>
      )}

      <div className="table-container">
        <h3>Liste des étudiants</h3>
        <input
          className="management-search"
          type="search"
          placeholder="Rechercher un étudiant..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        {loading && <p>Chargement...</p>}

        <div className="management-table-wrapper">
          <table className="management-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Nom</th>
                <th>Prénom</th>
                <th>Email</th>
                <th>Classe</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredEtudiants.map((etudiant) => (
                <tr key={etudiant.id}>
                  <td>{etudiant.id}</td>
                  <td>{etudiant.nom}</td>
                  <td>{etudiant.prenom}</td>
                  <td>{etudiant.email}</td>
                  <td>{etudiant.classe}</td>
                  <td>
                    <button type="button" onClick={() => openEditForm(etudiant)}>
                      Modifier
                    </button>
                    <button type="button" onClick={() => handleDelete(etudiant.id)}>
                      Supprimer
                    </button>
                  </td>
                </tr>
              ))}

              {!loading && filteredEtudiants.length === 0 && (
                <tr>
                  <td colSpan={6}>Aucun étudiant trouvé.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
