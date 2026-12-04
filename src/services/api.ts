
const SOAP_URL = import.meta.env.VITE_SOAP_URL || "http://localhost:3001/soap";
const SOAP_NAMESPACE = "http://tempuri.org/";

export type UserRole = "admin" | "teacher" | "student";

export interface AuthenticatedUser {
  id: number;
  email: string;
  role: UserRole;
}

export interface Etudiant {
  id: number;
  nom: string;
  prenom: string;
  email: string;
  classe: string;
}

type EtudiantInput = Omit<Etudiant, "id">;

export interface Enseignant {
  id: number;
  nom: string;
  prenom: string;
  email: string;
  specialite?: string | null;
}

export interface Matiere {
  id: number;
  nom: string;
  coefficient: number;
  enseignant_id?: number | null;
  enseignant_nom?: string | null;
  enseignant_prenom?: string | null;
}

export interface Note {
  id: number;
  etudiant_id: number;
  matiere_id: number;
  note: number;
  etudiant_nom: string;
  etudiant_prenom: string;
  matiere_nom: string;
}

type EnseignantInput = Omit<Enseignant, "id">;
type MatiereInput = Omit<Matiere, "id" | "enseignant_nom" | "enseignant_prenom">;
type NoteInput = Pick<Note, "etudiant_id" | "matiere_id" | "note">;

async function soapRequest<T>(
  operation: string,
  parameters: object = {}
): Promise<T> {
  const params = Object.entries(parameters)
    .map(([key, value]) => {
      const escaped = String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");

      return `<${key}>${escaped}</${key}>`;
    })
    .join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
    <soap:Envelope
      xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"
      xmlns:tns="${SOAP_NAMESPACE}">
      <soap:Body>
        <tns:${operation}>
          ${params}
        </tns:${operation}>
      </soap:Body>
    </soap:Envelope>`;

  const response = await fetch(SOAP_URL, {
    method: "POST",
    headers: {
      "Content-Type": "text/xml; charset=utf-8",
      SOAPAction: `${SOAP_NAMESPACE}${operation}`,
    },
    credentials: "include",
    body: xml,
  });

  const responseText = await response.text();

  const document = new DOMParser().parseFromString(
    responseText,
    "text/xml"
  );

  const fault = document.getElementsByTagNameNS(
    "http://schemas.xmlsoap.org/soap/envelope/",
    "Fault"
  )[0];

  if (fault) {
    throw new Error(
      fault.getElementsByTagName("faultstring")[0]?.textContent ||
      "Erreur SOAP"
    );
  }

  if (!response.ok) {
    throw new Error(`Erreur serveur: ${response.status}`);
  }

  const result = document.getElementsByTagName(
    `${operation}Result`
  )[0];

  if (!result) {
    throw new Error("Résultat SOAP introuvable");
  }

  try {
    return JSON.parse(result.textContent || "null") as T;
  } catch {
    throw new Error("Réponse SOAP JSON invalide");
  }
}

export const authAPI = {
  login: (email: string, password: string, role: UserRole) =>
    soapRequest<AuthenticatedUser>("login", { email, password, role }),

  current: () =>
    soapRequest<AuthenticatedUser | null>("authStatus"),

  logout: () =>
    soapRequest<{ success: boolean }>("logout"),
};

// ==========================
// ETUDIANTS
// ==========================

export const etudiantsAPI = {
  getAll: () =>
    soapRequest<Etudiant[]>("getEtudiants"),

  add: (data: EtudiantInput) =>
    soapRequest("addEtudiant", data),

  update: (data: Etudiant) =>
    soapRequest("updateEtudiant", data),

  delete: (id: number) =>
    soapRequest("deleteEtudiant", { id }),
};

export const enseignantsAPI = {
  getAll: () =>
    soapRequest<Enseignant[]>("getEnseignants"),

  add: (data: EnseignantInput) =>
    soapRequest("addEnseignant", data),

  update: (id: number, data: EnseignantInput) =>
    soapRequest("updateEnseignant", { id, ...data }),

  delete: (id: number) =>
    soapRequest("deleteEnseignant", { id }),
};

export const matieresAPI = {
  getAll: () =>
    soapRequest<Matiere[]>("getMatieres"),

  add: (data: MatiereInput) =>
    soapRequest("addMatiere", data),

  update: (id: number, data: MatiereInput) =>
    soapRequest("updateMatiere", { id, ...data }),

  delete: (id: number) =>
    soapRequest("deleteMatiere", { id }),
};

export const notesAPI = {
  getAll: () =>
    soapRequest<Note[]>("getNotes"),

  add: (data: NoteInput) =>
    soapRequest("addNote", data),

  update: (id: number, data: NoteInput) =>
    soapRequest("updateNote", { id, ...data }),

  delete: (id: number) =>
    soapRequest("deleteNote", { id }),
};
