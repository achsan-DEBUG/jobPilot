"use client";

import { Icon, faTrashCan } from "../../fa-icons";

export function DeleteVersionButton({ form }: { form: string }) {
  return (
    <button
      type="submit"
      form={form}
      className="button-danger"
      onClick={(event) => {
        if (!confirm("Supprimer définitivement cette version du CV ?")) event.preventDefault();
      }}
    >
      <Icon icon={faTrashCan} aria-hidden="true" />
      Supprimer
    </button>
  );
}
