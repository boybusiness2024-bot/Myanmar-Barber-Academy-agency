import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { generateId } from '../../lib/crypto';
import { saveFormFields } from '../../lib/store';
import { toSafeErrorMessage } from '../../lib/errors';
import type { FormField, FormFieldType } from '../../types';

interface FormBuilderTabProps {
  fields: FormField[];
}

const FIELD_TYPE_LABELS: Record<FormFieldType, string> = {
  text: 'Short Text',
  tel: 'Phone Number',
  number: 'Number',
  textarea: 'Long Text / Paragraph',
  select: 'Dropdown Select',
  date: 'Date Picker',
  file: 'File / Image Upload',
};

export function FormBuilderTab({ fields }: FormBuilderTabProps) {
  const [localFields, setLocalFields] = useState<FormField[]>(fields);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [error, setError] = useState('');

  const [label, setLabel] = useState('');
  const [type, setType] = useState<FormFieldType>('text');
  const [required, setRequired] = useState(true);
  const [placeholder, setPlaceholder] = useState('');
  const [optionsText, setOptionsText] = useState('');

  React.useEffect(() => {
    setLocalFields(fields);
  }, [fields]);

  const resetForm = () => {
    setEditingId(null);
    setLabel('');
    setType('text');
    setRequired(true);
    setPlaceholder('');
    setOptionsText('');
  };

  const startEdit = (f: FormField) => {
    setEditingId(f.id);
    setLabel(f.label);
    setType(f.type);
    setRequired(f.required);
    setPlaceholder(f.placeholder || '');
    setOptionsText((f.options || []).join(', '));
  };

  const persist = async (next: FormField[]) => {
    setSaving(true);
    setSavedNotice('');
    setError('');
    try {
      await saveFormFields(next);
      setLocalFields(next);
      setSavedNotice('Application form updated. Changes are now live for all applicants.');
    } catch (err) {
      setError(toSafeErrorMessage(err, 'Connection error while saving form fields.'));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveField = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;

    const parsedOptions =
      type === 'select'
        ? optionsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;

    let next: FormField[];
    if (editingId) {
      next = localFields.map((f) =>
        f.id === editingId
          ? {
              ...f,
              label: label.trim(),
              type,
              required,
              placeholder: placeholder.trim() || undefined,
              options: parsedOptions,
            }
          : f
      );
    } else {
      const newField: FormField = {
        id: generateId('field'),
        label: label.trim(),
        type,
        required,
        placeholder: placeholder.trim() || undefined,
        options: parsedOptions,
        order: localFields.length,
      };
      next = [...localFields, newField];
    }

    await persist(next);
    resetForm();
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= localFields.length) return;
    const copy = [...localFields];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    await persist(copy);
  };

  const handleDelete = async (id: string) => {
    const next = localFields.filter((f) => f.id !== id);
    await persist(next);
    if (editingId === id) resetForm();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-black">
          Application Form Builder
        </h2>
        <p className="mt-1 text-xs text-neutral-500">
          Add, edit, reorder, or remove fields. Every change immediately updates the applicant CV form.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}
      {savedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-black bg-neutral-50 px-4 py-3 text-xs font-semibold text-black">
          <Check className="h-4 w-4" />
          <span>{savedNotice}</span>
        </div>
      )}

      <form
        onSubmit={handleSaveField}
        className="card-elevated space-y-4 rounded-2xl p-6"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-black">
            {editingId ? 'Edit Form Field' : 'Add New Form Field'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs font-semibold text-neutral-500 hover:text-black cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              <span>Cancel</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
              Field Label *
            </label>
            <input
              type="text"
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Current Township / City"
              className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
              Field Type
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as FormFieldType)}
              className="mt-1.5 w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
            >
              {Object.entries(FIELD_TYPE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          {type !== 'file' && type !== 'select' && type !== 'date' && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
                Placeholder Hint
              </label>
              <input
                type="text"
                value={placeholder}
                onChange={(e) => setPlaceholder(e.target.value)}
                placeholder="e.g. Enter details..."
                className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
              />
            </div>
          )}

          {type === 'select' && (
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wide text-neutral-700">
                Dropdown Options (comma-separated) *
              </label>
              <input
                type="text"
                required
                value={optionsText}
                onChange={(e) => setOptionsText(e.target.value)}
                placeholder="e.g. Under 1 Year, 1-3 Years, 3+ Years"
                className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm text-black focus:border-black focus:outline-none"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-neutral-700">
            <input
              type="checkbox"
              checked={required}
              onChange={(e) => setRequired(e.target.checked)}
              className="h-4 w-4 accent-black"
            />
            <span>Required field</span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-full bg-black px-6 py-2.5 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : editingId ? (
              <Save className="h-3.5 w-3.5" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            <span>{editingId ? 'Save Field' : 'Add Field'}</span>
          </button>
        </div>
      </form>

      <div className="space-y-2.5">
        <div className="text-xs font-bold uppercase tracking-widest text-neutral-400">
          Active Form Fields ({localFields.length})
        </div>

        {localFields.map((f, index) => (
          <div
            key={f.id}
            className="card-elevated flex items-center justify-between gap-3 rounded-xl px-4 py-3"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-neutral-400">
                  {index + 1}.
                </span>
                <span className="truncate text-sm font-bold text-black">
                  {f.label}
                </span>
                {f.required && (
                  <span className="rounded-md bg-neutral-100 px-1.5 py-0.5 text-[10px] font-bold text-black">
                    Required
                  </span>
                )}
              </div>
              <div className="mt-0.5 text-[11px] text-neutral-500">
                {FIELD_TYPE_LABELS[f.type]}
                {f.options?.length ? ` • [${f.options.join(', ')}]` : ''}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                disabled={index === 0 || saving}
                onClick={() => handleMove(index, -1)}
                title="Move up"
                className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-black disabled:opacity-30 cursor-pointer"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={index === localFields.length - 1 || saving}
                onClick={() => handleMove(index, 1)}
                title="Move down"
                className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-black disabled:opacity-30 cursor-pointer"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => startEdit(f)}
                title="Edit field"
                className="rounded-lg p-1.5 text-neutral-500 hover:bg-neutral-100 hover:text-black cursor-pointer"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleDelete(f.id)}
                title="Delete field"
                className="rounded-lg p-1.5 text-neutral-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
