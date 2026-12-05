import { FiSearch } from "react-icons/fi";
import { Input } from "./Input";

/** Search box. Pass value/onChange to make it work; label is for screen readers. */
export function SearchBar({ placeholder = "Search…", className, value, onChange, label, ...props }) {
  return (
    <div className={className} role="search">
      <Input
        aria-label={label || placeholder}
        icon={FiSearch}
        onChange={onChange}
        placeholder={placeholder}
        type="search"
        value={value}
        {...props}
      />
    </div>
  );
}
