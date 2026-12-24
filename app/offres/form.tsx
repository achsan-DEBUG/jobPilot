"use client";

import { useActionState, useState } from "react";
import type { Models } from "@/generated/prisma/contract";
import { FIELDS, STATUSES } from "@/lib/offer-fields";
import { save } from "../actions";
import { SubmitButton } from "../submit-button";
import { faFloppyDisk, faPlus } from "../fa-icons";

type OfferFormData = Pick<
  Models.JobOffer,
  (typeof FIELDS)[number][0] | "id" | "status" | "description" | "notes"
>;

export function OfferForm({ o }: { o?: OfferFormData }) {
  const [state, action] = useActionState(save, { error: "" });
  const [values, setValues] = useState({
    title: o?.title ?? "",
    company: o?.company ?? "",
    location: o?.location ?? "",
    contract: o?.contract ?? "",
    remote: o?.remote ?? "",
    salary: o?.salary ?? "",
    url: o?.url ?? "",
    status: o?.status ?? STATUSES[0],
    description: o?.description ?? "",
    notes: o?.notes ?? "",
  });
  return (
    <form action={action} className={`${o ? "card " : ""}grid gap-4 md:grid-cols-2`}>
      <input type="hidden" name="id" value={o?.id ?? ""} />
      {o && <input type="hidden" name="originalDescription" value={o.description} />}
      {state.error && (
        <p className="err md:col-span-2" role="alert">
          {state.error}
        </p>
      )}
      <div className="md:col-span-2">
        <h2>{o ? "Modifier les informations" : "Détails de l’offre"}</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Les champs marqués d’un astérisque sont nécessaires.
        </p>
      </div>
      {FIELDS.map(([n, label]) => (
        <label key={n} className={`field-label ${n === "url" ? "md:col-span-2" : ""}`}>
          {label}
          {(n === "title" || n === "company") && (
            <span className="text-red-700 dark:text-red-300"> *</span>
          )}
          <input
            name={n}
            type={n === "url" ? "url" : "text"}
            required={n === "title" || n === "company"}
            value={values[n]}
            onChange={(event) => setValues({ ...values, [n]: event.target.value })}
            placeholder={
              n === "url"
                ? "https://…"
                : n === "title"
                  ? "Ex. Développeur·se logiciel"
                  : n === "company"
                    ? "Nom de l’entreprise"
                    : ""
            }
            className="mt-1.5"
          />
        </label>
      ))}
      <label className="field-label">
        Statut
        <select
          name="status"
          value={values.status}
          onChange={(event) => setValues({ ...values, status: event.target.value })}
          className="mt-1.5"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <div className="hidden md:block" />
      <label className="field-label md:col-span-2">
        Description de l’offre
        <span className="mt-1 block text-xs font-normal text-slate-600 dark:text-slate-300">
          Ajoutez le texte de l’annonce pour activer l’analyse IA.
        </span>
        <textarea
          name="description"
          rows={8}
          value={values.description}
          onChange={(event) => setValues({ ...values, description: event.target.value })}
          placeholder="Collez ici les missions, compétences et critères recherchés…"
          className="mt-2"
        />
      </label>
      <label className="field-label md:col-span-2">
        Notes personnelles
        <textarea
          name="notes"
          rows={3}
          value={values.notes}
          onChange={(event) => setValues({ ...values, notes: event.target.value })}
          placeholder="Échéance, contact, points à préparer…"
          className="mt-1.5"
        />
      </label>
      <div className="md:col-span-2">
        <SubmitButton
          icon={o ? faFloppyDisk : faPlus}
          pendingText={o ? "Enregistrement…" : "Création…"}
        >
          {o ? "Enregistrer les modifications" : "Ajouter l’offre"}
        </SubmitButton>
      </div>
    </form>
  );
}
