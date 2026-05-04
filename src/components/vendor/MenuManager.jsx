import { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { toast } from "sonner";
import { ImagePlus, Pencil, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  addMenuItem,
  deleteMenuItem,
  getVendorMenu,
  updateMenuItem,
  uploadMenuImage,
} from "@/services/api";

const INITIAL_FORM_STATE = {
  name: "",
  description: "",
  price_mc: "",
  addons: [],
  image_url: "",
  is_active: true,
};

function createBlankAddon() {
  return {
    id: `addon-${Date.now()}`,
    name: "",
    price_mc: "",
  };
}

function normalizeAddonsForForm(value) {
  return Array.isArray(value)
    ? value.map((addon, index) => ({
      id: String(addon?.id ?? `addon-${Date.now()}-${index}`),
      name: addon?.name ?? "",
      price_mc: addon?.price_mc ?? addon?.price ?? "",
    }))
    : [];
}

function formatMc(value) {
  return Number(value ?? 0).toLocaleString(undefined, {
    maximumFractionDigits: 2,
  });
}

function MenuImage({ item }) {
  if (item.image_url) {
    return (
      <img
        src={item.image_url}
        alt={item.name}
        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
      />
    );
  }

  return (
    <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_20%_20%,rgba(190,242,100,0.28),transparent_30%),linear-gradient(135deg,#27272a,#09090b)]">
      <ImagePlus className="size-10 text-zinc-500" />
    </div>
  );
}

function AvailabilityBadge({ isActive }) {
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-black uppercase tracking-[0.14em] ${
      isActive
        ? "bg-lime-300 text-zinc-950"
        : "bg-zinc-800 text-zinc-300 ring-1 ring-inset ring-zinc-700"
    }`}
    >
      {isActive ? "Available" : "Sold Out"}
    </span>
  );
}

export default function MenuManager() {
  const { vendor } = useOutletContext();
  const vendorProfileId = vendor?.profile_id ?? vendor?.id;
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [error, setError] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState(() => ({ ...INITIAL_FORM_STATE }));
  const [imagePreviewUrl, setImagePreviewUrl] = useState("");

  const sortedItems = useMemo(() => (
    [...items].sort((left, right) => {
      if (left.is_active !== right.is_active) return left.is_active ? -1 : 1;
      return String(left.name ?? "").localeCompare(String(right.name ?? ""));
    })
  ), [items]);

  async function loadMenu() {
    if (!vendorProfileId) return;

    try {
      setError(null);
      setIsLoading(true);
      const rows = await getVendorMenu(vendorProfileId);
      setItems(rows);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to load menu.";
      setError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadMenu();
  }, [vendorProfileId]);

  useEffect(() => () => {
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
    }
  }, [imagePreviewUrl]);

  function resetForm() {
    setEditingItem(null);
    setFormData({ ...INITIAL_FORM_STATE, addons: [] });
    setImagePreviewUrl("");
    setIsUploadingImage(false);
  }

  function openAddModal() {
    resetForm();
    setIsModalOpen(true);
  }

  function openEditModal(item) {
    setEditingItem(item);
    setFormData({
      name: item.name ?? "",
      description: item.description ?? "",
      price_mc: item.price_mc ?? "",
      addons: normalizeAddonsForForm(item.addons),
      image_url: item.image_url ?? "",
      is_active: item.is_active !== false,
    });
    setImagePreviewUrl(item.image_url ?? "");
    setIsModalOpen(true);
  }

  function closeModal() {
    setIsModalOpen(false);
    resetForm();
  }

  function updateFormField(field, value) {
    setFormData((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function addAddonRow() {
    setFormData((current) => ({
      ...current,
      addons: [...current.addons, createBlankAddon()],
    }));
  }

  function updateAddonRow(addonId, field, value) {
    setFormData((current) => ({
      ...current,
      addons: current.addons.map((addon) => (
        addon.id === addonId ? { ...addon, [field]: value } : addon
      )),
    }));
  }

  function removeAddonRow(addonId) {
    setFormData((current) => ({
      ...current,
      addons: current.addons.filter((addon) => addon.id !== addonId),
    }));
  }

  async function handleImageChange(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    const nextPreviewUrl = URL.createObjectURL(file);
    setImagePreviewUrl((currentPreviewUrl) => {
      if (currentPreviewUrl && currentPreviewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(currentPreviewUrl);
      }

      return nextPreviewUrl;
    });

    setIsUploadingImage(true);

    try {
      const uploadedImage = await uploadMenuImage(file);
      updateFormField("image_url", uploadedImage.publicUrl);
      toast.success("Menu image uploaded.");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Image upload failed.";
      toast.error(message);
    } finally {
      setIsUploadingImage(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!vendorProfileId || isUploadingImage) return;

    const payload = {
      vendor_profile_id: vendorProfileId,
      name: formData.name,
      description: formData.description,
      price_mc: Number(formData.price_mc),
      addons: formData.addons.map((addon) => ({
        id: addon.id,
        name: addon.name,
        price_mc: Number(addon.price_mc),
      })),
      image_url: formData.image_url,
      is_active: formData.is_active,
    };

    setIsSaving(true);

    try {
      const savedItem = editingItem
        ? await updateMenuItem(editingItem.id, payload)
        : await addMenuItem(payload);

      setItems((currentItems) => {
        if (!editingItem) return [savedItem, ...currentItems];
        return currentItems.map((item) => (item.id === savedItem.id ? savedItem : item));
      });
      toast.success(editingItem ? "Menu item updated." : "Menu item added.");
      closeModal();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to save menu item.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(item) {
    const confirmed = window.confirm(`Remove ${item.name} from your menu?`);

    if (!confirmed) return;

    try {
      const result = await deleteMenuItem(item.id);

      if (result?.deleted) {
        setItems((currentItems) => currentItems.filter((currentItem) => currentItem.id !== item.id));
      } else {
        setItems((currentItems) => currentItems.map((currentItem) => (
          currentItem.id === item.id ? { ...currentItem, is_active: false } : currentItem
        )));
      }

      toast.success("Menu item removed.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to remove menu item.");
    }
  }

  return (
    <section className="mx-auto w-full max-w-7xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">Menu control</p>
          <h2 className="mt-2 text-3xl font-black tracking-tight text-zinc-900 dark:text-white md:text-4xl">
            Menu Manager
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Keep your live menu tight: upload item photos, set prices in Meal Credits, and mark dishes sold out before the queue gets messy.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={loadMenu}
            disabled={isLoading}
            className="h-11 rounded-full border-zinc-200 bg-white px-4 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            <RefreshCw className={`size-4 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            type="button"
            onClick={openAddModal}
            className="h-11 rounded-full bg-lime-300 px-5 font-black text-zinc-950 hover:bg-lime-200"
          >
            <Plus className="size-4" />
            Add Item
          </Button>
        </div>
      </div>

      {error ? (
        <div className="rounded-3xl border border-red-200 bg-red-50 p-5 text-sm text-red-700 dark:border-red-500/30 dark:bg-red-950/20 dark:text-red-100">
          {error}
        </div>
      ) : null}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-80 animate-pulse rounded-3xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900" />
          ))}
        </div>
      ) : sortedItems.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-zinc-200 bg-white/70 p-10 text-center dark:border-zinc-700 dark:bg-zinc-900/60">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-zinc-100 text-orange-500 dark:bg-zinc-800 dark:text-lime-300">
            <ImagePlus className="size-7" />
          </div>
          <h3 className="mt-5 text-xl font-black text-zinc-900 dark:text-white">No menu items yet</h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-zinc-500 dark:text-zinc-400">
            Add your first dish so students can see what is available before they order.
          </p>
          <Button
            type="button"
            onClick={openAddModal}
            className="mt-6 h-11 rounded-full bg-lime-300 px-5 font-black text-zinc-950 hover:bg-lime-200"
          >
            <Plus className="size-4" />
            Add First Item
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {sortedItems.map((item) => (
            <article
              key={item.id}
              className="group overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-orange-300 hover:shadow-xl hover:shadow-zinc-950/10 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-2xl dark:shadow-black/20 dark:hover:border-lime-300/30 dark:hover:shadow-lime-950/20"
            >
              <div className="relative aspect-[16/10] overflow-hidden bg-zinc-950">
                <MenuImage item={item} />
                <div className="absolute left-4 top-4">
                  <AvailabilityBadge isActive={item.is_active} />
                </div>
              </div>
              <div className="space-y-4 p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="truncate text-xl font-black tracking-tight text-zinc-900 dark:text-white">{item.name}</h3>
                    <p className="mt-1 line-clamp-2 min-h-10 text-sm leading-5 text-zinc-500 dark:text-zinc-400">
                      {item.description || "No description added yet."}
                    </p>
                    {item.addons?.length ? (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {item.addons.slice(0, 3).map((addon) => (
                          <span
                            key={addon.id ?? addon.name}
                            className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-bold text-zinc-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                          >
                            + {addon.name} {formatMc(addon.price_mc)} MC
                          </span>
                        ))}
                        {item.addons.length > 3 ? (
                          <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-bold text-zinc-500 dark:border-zinc-700 dark:bg-zinc-950">
                            +{item.addons.length - 3} more
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                  <div className="rounded-2xl bg-zinc-100 px-3 py-2 text-right shadow-inner shadow-zinc-950/5 dark:bg-zinc-950 dark:shadow-black/30">
                    <p className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">MC</p>
                    <p className="text-lg font-black text-orange-600 dark:text-lime-300">{formatMc(item.price_mc)}</p>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => openEditModal(item)}
                    className="h-10 flex-1 rounded-full border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <Pencil className="size-4" />
                    Edit
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => handleDelete(item)}
                    className="h-10 rounded-full px-3 text-red-300 hover:bg-red-950/40 hover:text-red-200"
                    aria-label={`Remove ${item.name}`}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {isModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 px-3 py-4 backdrop-blur-sm sm:items-center">
          <form
            onSubmit={handleSubmit}
            className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-zinc-200 bg-white p-5 text-zinc-900 shadow-2xl shadow-zinc-950/20 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:shadow-black/60 sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {editingItem ? "Edit item" : "New item"}
                </p>
                <h3 className="mt-2 text-2xl font-black tracking-tight text-zinc-900 dark:text-white">
                  {editingItem ? "Update Menu Item" : "Add Menu Item"}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="flex size-10 items-center justify-center rounded-full border border-zinc-200 bg-zinc-50 text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                aria-label="Close menu item form"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="mt-6 grid gap-5 md:grid-cols-[0.9fr_1.1fr]">
              <div className="space-y-3">
                <Label htmlFor="menu-image" className="text-zinc-700 dark:text-zinc-300">Item Image</Label>
                <div className="overflow-hidden rounded-3xl border border-dashed border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900">
                  <div className="aspect-[4/3]">
                    {imagePreviewUrl ? (
                      <img
                        src={imagePreviewUrl}
                        alt="Menu item preview"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-zinc-500">
                        <ImagePlus className="size-10" />
                        <span className="text-sm font-semibold">Upload food photo</span>
                      </div>
                    )}
                  </div>
                  <div className="border-t border-zinc-200 p-3 dark:border-zinc-800">
                    <Input
                      id="menu-image"
                      type="file"
                      accept="image/*"
                      onChange={handleImageChange}
                      disabled={isUploadingImage || isSaving}
                      className="border-zinc-200 bg-white text-zinc-900 file:mr-3 file:rounded-full file:border-0 file:bg-orange-500 file:px-3 file:py-1 file:text-sm file:font-black file:text-white dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:file:bg-lime-300 dark:file:text-zinc-950"
                    />
                    <p className="mt-2 text-xs leading-5 text-zinc-500">
                      JPG, PNG, or WebP. Max 5MB.
                    </p>
                    {isUploadingImage ? (
                      <p className="mt-2 flex items-center gap-2 text-xs font-semibold text-orange-600 dark:text-lime-300">
                        <RefreshCw className="size-3 animate-spin" />
                        Uploading image...
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="menu-name" className="text-zinc-700 dark:text-zinc-300">Item Name</Label>
                  <Input
                    id="menu-name"
                    value={formData.name}
                    onChange={(event) => updateFormField("name", event.target.value)}
                    placeholder="Jollof Rice & Chicken"
                    required
                    className="h-12 border-zinc-200 bg-white text-zinc-900 placeholder:text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-600"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="menu-description" className="text-zinc-700 dark:text-zinc-300">Description</Label>
                  <textarea
                    id="menu-description"
                    value={formData.description}
                    onChange={(event) => updateFormField("description", event.target.value)}
                    rows={4}
                    placeholder="Short kitchen note, portion details, spice level..."
                    className="w-full resize-none rounded-md border border-zinc-200 bg-white px-3 py-3 text-sm text-zinc-900 outline-none transition-colors placeholder:text-zinc-400 focus:border-orange-400 focus:ring-2 focus:ring-orange-200 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-600 dark:focus:border-lime-300/70 dark:focus:ring-lime-300/20"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="menu-price" className="text-zinc-700 dark:text-zinc-300">Price (MC)</Label>
                  <Input
                    id="menu-price"
                    type="number"
                    min="1"
                    step="0.01"
                    value={formData.price_mc}
                    onChange={(event) => updateFormField("price_mc", event.target.value)}
                    placeholder="35"
                    required
                    className="h-12 border-zinc-200 bg-white text-zinc-900 placeholder:text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-600"
                  />
                </div>

                <button
                  type="button"
                  aria-pressed={formData.is_active}
                  onClick={() => updateFormField("is_active", !formData.is_active)}
                  className="flex w-full items-center justify-between rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-left transition-colors hover:border-orange-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-lime-300/40"
                >
                  <span>
                    <span className="block font-black text-zinc-900 dark:text-zinc-100">Is Available</span>
                    <span className="text-sm text-zinc-500 dark:text-zinc-500">
                      Sold out items stay visible to you, but students cannot order them.
                    </span>
                  </span>
                  <span className={`relative flex h-8 w-14 items-center rounded-full p-1 transition-colors ${
                    formData.is_active ? "bg-lime-300" : "bg-zinc-700"
                  }`}>
                    <span className={`size-6 rounded-full bg-white shadow-lg transition-transform ${
                      formData.is_active ? "translate-x-6" : "translate-x-0"
                    }`}
                    />
                  </span>
                </button>
              </div>
            </div>

            <div className="mt-6 rounded-3xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900/70">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Extras & Add-ons
                  </p>
                  <p className="mt-1 text-sm leading-5 text-zinc-500 dark:text-zinc-500">
                    Build modular sides for dishes like Waakye, rice bowls, and protein combos.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={addAddonRow}
                  className="h-10 rounded-full border-zinc-200 bg-white px-4 font-black text-zinc-700 hover:bg-zinc-100 dark:border-lime-300/30 dark:bg-zinc-950 dark:text-lime-300 dark:hover:bg-lime-300 dark:hover:text-zinc-950"
                >
                  <Plus className="size-4" />
                  Add Extra
                </Button>
              </div>

              <div className="mt-4 space-y-3">
                {formData.addons.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-zinc-200 bg-white p-4 text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-950">
                    No extras yet. Add options like Boiled Egg, Gari, Wele, Avocado, or extra chicken.
                  </div>
                ) : (
                  formData.addons.map((addon, index) => (
                    <div
                      key={addon.id}
                      className="grid gap-3 rounded-2xl border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950 sm:grid-cols-[1fr_9rem_auto] sm:items-end"
                    >
                      <div className="space-y-2">
                        <Label htmlFor={`addon-name-${addon.id}`} className="text-zinc-600 dark:text-zinc-400">
                          Add-on Name
                        </Label>
                        <Input
                          id={`addon-name-${addon.id}`}
                          value={addon.name}
                          onChange={(event) => updateAddonRow(addon.id, "name", event.target.value)}
                          placeholder={index === 0 ? "Boiled Egg" : "Extra side"}
                          className="h-11 border-zinc-200 bg-white text-zinc-900 placeholder:text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-600"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor={`addon-price-${addon.id}`} className="text-zinc-600 dark:text-zinc-400">
                          Price (MC)
                        </Label>
                        <Input
                          id={`addon-price-${addon.id}`}
                          type="number"
                          min="0"
                          step="0.01"
                          value={addon.price_mc}
                          onChange={(event) => updateAddonRow(addon.id, "price_mc", event.target.value)}
                          placeholder="1.5"
                          className="h-11 border-zinc-200 bg-white text-zinc-900 placeholder:text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-600"
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => removeAddonRow(addon.id)}
                        className="h-11 rounded-full px-3 text-red-300 hover:bg-red-950/40 hover:text-red-200"
                        aria-label="Remove add-on"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="ghost"
                onClick={closeModal}
                disabled={isSaving}
                className="h-11 rounded-full px-5 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-900 dark:hover:text-white"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSaving || isUploadingImage}
                className="h-11 rounded-full bg-lime-300 px-6 font-black text-zinc-950 hover:bg-lime-200"
              >
                {isSaving ? <RefreshCw className="size-4 animate-spin" /> : null}
                {editingItem ? "Save Changes" : "Create Item"}
              </Button>
            </div>
          </form>
        </div>
      ) : null}
    </section>
  );
}
