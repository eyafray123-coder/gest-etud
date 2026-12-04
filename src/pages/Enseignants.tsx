import "./Management.css";

import { useEffect, useState, type FormEvent } from "react";
import { enseignantsAPI, type Enseignant } from "../services/api";
import "./Management.css";

const emptyForm = {
  nom: "",
  prenom: "",
  email: "",
  specialite: "",
};

export default function Enseignants() {
  const [enseignants, setEnseignants] = useState<Enseignant[]>([]);
  const [formData, setFormData] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function loadEnseignants() {
    try {
      setLoading(true);
      setError("");
      const data = await enseignantsAPI.getAll();
      setEnseignants(data);
    } catch (err) {
      console.error(err);
      setError("Impossible de charger les enseignants.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void Promise.resolve().then(loadEnseignants);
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

  function openEditForm(enseignant: Enseignant) {
    setEditingId(enseignant.id);
    setFormData({
      nom: enseignant.nom,
      prenom: enseignant.prenom,
      email: enseignant.email,
      specialite: enseignant.specialite ?? "",
    });
    setError("");
    setShowForm(true);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (!formData.nom.trim() || !formData.prenom.trim() || !formData.email.trim()) {
      setError("Veuillez remplir le nom, le prénom et l'email.");
      return;
    }

    try {
      setLoading(true);

      if (editingId !== null) {
        await enseignantsAPI.update(editingId, formData);
        alert("Enseignant modifié avec succès !");
      } else {
        await enseignantsAPI.add(formData);
        alert("Enseignant ajouté avec succès !");
      }

      setShowForm(false);
      setEditingId(null);
      setFormData(emptyForm);
      await loadEnseignants();
    } catch (err) {
      console.error("Erreur SOAP enseignant :", err);
      setError("L'enregistrement a échoué. Vérifiez le serveur SOAP.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: number) {
    if (!window.confirm("Voulez-vous vraiment supprimer cet enseignant ?")) return;

    try {
      setLoading(true);
      await enseignantsAPI.delete(id);
      await loadEnseignants();
      alert("Enseignant supprimé avec succès !");
    } catch (err) {
      console.error(err);
      setError("La suppression a échoué.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="management-page">
      <div className="management-header">
        <div>
          <h2>Gestion des enseignants</h2>
          <p>Ajouter, modifier et gérer les enseignants.</p>
        </div>

        <button className="primary-btn" type="button" onClick={openAddForm}>
          + Ajouter un enseignant
        </button>
      </div>

      {error && <p className="error-message">{error}</p>}

      {showForm && (
        <form className="management-form" onSubmit={handleSubmit}>
          <h3>{editingId !== null ? "Modifier l'enseignant" : "Ajouter un enseignant"}</h3>

          <div className="form-grid">
            <input name="nom" placeholder="Nom" value={formData.nom}
              onChange={handleChange} required />
            <input name="prenom" placeholder="Prénom" value={formData.prenom}
              onChange={handleChange} required />
            <input name="email" type="email" placeholder="Email" value={formData.email}
              onChange={handleChange} required />
            <input name="specialite" placeholder="Spécialité" value={formData.specialite}
              onChange={handleChange} />
          </div>

          <div className="form-actions">
            <button className="primary-btn" type="submit" disabled={loading}>
              {loading ? "Enregistrement..." : editingId !== null ? "Enregistrer les modifications" : "Ajouter"}
            </button>
            <button className="secondary-btn" type="button"
              onClick={() => setShowForm(false)}>
              Annuler
            </button>
          </div>
        </form>
      )}

      <div className="table-container">
        <h3>Liste des enseignants</h3>

        {loading && <p>Chargement...</p>}

        <table className="management-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Nom</th>
              <th>Prénom</th>
              <th>Email</th>
              <th>Spécialité</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {enseignants.map((enseignant) => (
              <tr key={enseignant.id}>
                <td>{enseignant.id}</td>
                <td>{enseignant.nom}</td>
                <td>{enseignant.prenom}</td>
                <td>{enseignant.email}</td>
                <td>{enseignant.specialite || "—"}</td>
                <td>
                  <button className="edit-btn" type="button"
                    onClick={() => openEditForm(enseignant)}>Modifier</button>
                  <button className="delete-btn" type="button"
                    onClick={() => handleDelete(enseignant.id)}>Supprimer</button>
                </td>
              </tr>
            ))}

            {!loading && enseignants.length === 0 && (
              <tr><td colSpan={6}>Aucun enseignant trouvé.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
