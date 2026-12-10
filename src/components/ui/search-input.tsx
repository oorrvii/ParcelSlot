import { buttonStyles } from "@/components/ui/button";
import { inputClass } from "@/components/ui/form-field";

/** Plain GET form: works without JavaScript and keeps filters in the URL. */
export function SearchInput({ defaultValue, placeholder, hidden }: { defaultValue?: string; placeholder: string; hidden?: Record<string, string> }) {
  return (
    <form role="search" method="get" className="flex w-full gap-2 sm:max-w-md">
      <input type="search" name="q" defaultValue={defaultValue} placeholder={placeholder} aria-label={placeholder} maxLength={80} className={inputClass} />
      {hidden ? Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />) : null}
      <button type="submit" className={buttonStyles("secondary")}>
        Search
      </button>
    </form>
  );
}
