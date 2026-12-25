"use client";
import type { Category } from "@/types";
import { PageHeader } from "@/components/common/PageHeader";
import { SimpleMasterTable } from "@/components/masters/SimpleMasterTable";
import { useMasterStore } from "@/lib/store/useMasterStore";

export default function CategoriesPage() {
  const categories = useMasterStore((s) => s.categories);
  const items = useMasterStore((s) => s.items);
  const upsertCategory = useMasterStore((s) => s.upsertCategory);
  const deleteCategory = useMasterStore((s) => s.deleteCategory);
  return (
    <>
      <PageHeader title="Categories" description="Group items for filtering, reporting and analysis." breadcrumbs={[{ label: "Masters", href: "/masters" }, { label: "Categories" }]} />
      <SimpleMasterTable<Category>
        title="Item Categories"
        entityName="Category"
        rows={categories}
        onSave={upsertCategory}
        onDelete={deleteCategory}
        usage={(c) => items.filter((i) => i.category === c.name).length}
        fields={[
          { key: "name", label: "Category Name", required: true, unique: true },
          { key: "description", label: "Description" },
        ]}
      />
    </>
  );
}
