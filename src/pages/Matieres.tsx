
import { useEffect, useState, type FormEvent } from "react";
import {
  matieresAPI,
  enseignantsAPI,
  type Matiere,
  type Enseignant,
} from "../services/api";
import "./Management.css";

const emptyForm = {
  nom: "",
  coefficient: "",
  enseignant_id: "",
};

export default function Matieres() {
  const [matieres, setMatieres] = useState<Matiere[]>([]);
  const [enseignants, setEnseignants] = useState<Enseignant[]>([]);
  const [formData, setFormData] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function loadData() {
    try {
      setLoading(true);
      setError("");

      const [matieresData, enseignantsData] = await Promise.all([
        matieresAPI.getAll(),
        enseignantsAPI.getAll(),
      ]);

      setMatieres(matieresData);
      setEnseignants(enseignantsData);
    } catch (err) {
      console.error(err);
      setError("Impossible de charger les matières ou les enseignants.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void Promise.resolve().then(loadData);
  }, []);

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) {
    const { name, value } = e.target;
    setFormData((previous) => ({ ...previous, [name]: value }));
  }

  function openAddForm() {
    setEditingId(null);
    setFormData(emptyForm);
    setError("");
    setShowForm(true);
  }

  function openEditForm(matiere: Matiere) {
    setEditingId(matiere.id);
    setFormData({
      nom: matiere.nom,
      coefficient: String(matiere.coefficient),
      enseignant_id: matiere.enseignant_id
        ? String(matiere.enseignant_id)
        : "",
    });
    setError("");
    setShowForm(true);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    const coefficient = Number(formData.coefficient);

    if (!formData.nom.trim() || !formData.coefficient.trim() ||
        !Number.isFinite(coefficient) || coefficient <= 0) {
      setError("Veuillez saisir un nom et un coefficient valide.");
      return;
    }

    const payload = {
      nom: formData.nom.trim(),
      coefficient,
      enseignant_id: formData.enseignant_id
        ? Number(formData.enseignant_id)
        : null,
    };

    try {
      setLoading(true);

      if (editingId !== null) {
        await matieresAPI.update(editingId, payload);
        alert("Matière modifiée avec succès !");
      } else {
        await matieresAPI.add(payload);
        alert("Matière ajoutée avec succès !");
      }

      setShowForm(false);
      setEditingId(null);
      setFormData(emptyForm);
      await loadData();
    } catch (err) {
      console.error("Erreur SOAP matière :", err);
      setError("L'enregistrement de la matière a échoué.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: number) {
    if (!window.confirm("Voulez-vous vraiment supprimer cette matière ?")) return;

    try {
      setLoading(true);
      await matieresAPI.delete(id);
      await loadData();
      alert("Matière supprimée avec succès !");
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
          <h2>Gestion des matières</h2>
          <p>Ajouter des matières et leur affecter un enseignant.</p>
        </div>

        <button className="primary-btn" type="button" onClick={openAddForm}>
          + Ajouter une matière
        </button>
      </div>

      {error && <p className="error-message">{error}</p>}

      {showForm && (
        <form className="management-form" onSubmit={handleSubmit}>
          <h3>{editingId !== null ? "Modifier la matière" : "Ajouter une matière"}</h3>

          <div className="form-grid">
            <input
              name="nom"
              placeholder="Nom de la matière"
              value={formData.nom}
              onChange={handleChange}
              required
            />

            <input
              name="coefficient"
              type="number"
              min="0.01"
              step="0.01"
              placeholder="Coefficient"
              value={formData.coefficient}
              onChange={handleChange}
              required
            />

            <select
              name="enseignant_id"
              value={formData.enseignant_id}
              onChange={handleChange}
            >
              <option value="">Choisir un enseignant (facultatif)</option>
              {enseignants.map((enseignant) => (
                <option key={enseignant.id} value={enseignant.id}>
                  {enseignant.nom} {enseignant.prenom}
                </option>
              ))}
            </select>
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
        <h3>Liste des matières</h3>

        {loading && <p>Chargement...</p>}

        <table className="management-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Matière</th>
              <th>Coefficient</th>
              <th>Enseignant</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {matieres.map((matiere) => (
              <tr key={matiere.id}>
                <td>{matiere.id}</td>
                <td>{matiere.nom}</td>
                <td>{matiere.coefficient}</td>
                <td>
                  {matiere.enseignant_nom
                    ? `${matiere.enseignant_nom} ${matiere.enseignant_prenom ?? ""}`
                    : "Non affecté"}
                </td>
                <td>
                  <button className="edit-btn" type="button"
                    onClick={() => openEditForm(matiere)}>Modifier</button>
                  <button className="delete-btn" type="button"
                    onClick={() => handleDelete(matiere.id)}>Supprimer</button>
                </td>
              </tr>
            ))}

            {!loading && matieres.length === 0 && (
              <tr><td colSpan={5}>Aucune matière trouvée.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
