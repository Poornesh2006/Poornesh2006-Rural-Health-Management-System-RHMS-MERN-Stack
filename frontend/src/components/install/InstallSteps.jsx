import { useTranslation } from "react-i18next";
import { FiCheckCircle, FiDownload, FiMonitor, FiMoreVertical, FiPlusSquare, FiShare } from "react-icons/fi";
import { LogoMark } from "../ui/Logo";

/*
 * Drawn steps for each way to install. The phone and browser menus are
 * simple drawings; the part to press has an orange frame.
 */
const press = "rounded-md border-2 border-amber-500 bg-amber-50 font-semibold text-slate-900";
const line = (width) => <span className="block h-1.5 rounded-full bg-slate-200" style={{ width }} />;

function Phone({ children }) {
  return <div className="flex h-44 w-28 shrink-0 flex-col overflow-hidden rounded-2xl border-4 border-slate-700 bg-white text-[10px] leading-tight text-slate-700">{children}</div>;
}
function PageLines() {
  return (
    <div className="flex-1 space-y-2 p-2">
      <LogoMark size={18} />
      {line("80%")}
      {line("60%")}
      {line("70%")}
    </div>
  );
}
function Menu({ items, icon: Icon }) {
  return (
    <div className="mt-auto space-y-1.5 rounded-t-xl border-t border-slate-200 bg-slate-50 p-2 shadow-lg">
      {line("50%")}
      <p className={`flex items-center gap-1 p-1 ${press}`}>
        {Icon ? <Icon className="shrink-0" size={11} /> : null} {items}
      </p>
      {line("65%")}
    </div>
  );
}
function Home() {
  return (
    <Phone>
      <div className="flex flex-1 flex-col items-center justify-center gap-1 bg-teal-50">
        <span className={`flex flex-col items-center gap-1 p-2 ${press}`}>
          <LogoMark size={36} /> RHMS
        </span>
      </div>
    </Phone>
  );
}
function Browser({ children, bar }) {
  return (
    <div className="flex h-44 w-full max-w-56 flex-col overflow-hidden rounded-lg border-4 border-slate-700 bg-white text-[10px] leading-tight text-slate-700">
      <div className="flex items-center gap-1.5 border-b border-slate-200 bg-slate-100 p-1.5">
        <span className="h-2 w-2 rounded-full bg-slate-300" />
        <span className="flex h-5 min-w-0 flex-1 items-center justify-end rounded-full bg-white px-1">{bar}</span>
        <FiMoreVertical size={11} />
      </div>
      <div className="flex flex-1 items-center justify-center p-2">{children}</div>
    </div>
  );
}

const DRAWINGS = {
  iphone: [
    () => (
      <Phone>
        <PageLines />
        <div className="flex justify-around border-t border-slate-200 p-1.5">
          {line("14px")}
          <span className={`p-1 ${press}`}>
            <FiShare size={14} />
          </span>
          {line("14px")}
        </div>
      </Phone>
    ),
    (t) => (
      <Phone>
        <PageLines />
        <Menu icon={FiPlusSquare} items={t("install.draw.addToHome")} />
      </Phone>
    ),
    (t) => (
      <Phone>
        <div className="flex items-center justify-between border-b border-slate-200 p-2">
          {line("24px")} <span className={`px-1.5 py-0.5 ${press}`}>{t("install.draw.add")}</span>
        </div>
        <div className="flex items-center gap-2 p-2">
          <LogoMark size={26} /> RHMS
        </div>
      </Phone>
    ),
    () => <Home />,
  ],
  android: [
    () => (
      <Phone>
        <div className="flex items-center gap-1 border-b border-slate-200 p-1.5">
          <span className="h-3 flex-1 rounded-full bg-slate-100" />
          <span className={`p-0.5 ${press}`}>
            <FiMoreVertical size={13} />
          </span>
        </div>
        <PageLines />
      </Phone>
    ),
    (t) => (
      <Phone>
        <PageLines />
        <Menu icon={FiDownload} items={t("install.draw.installApp")} />
      </Phone>
    ),
    () => <Home />,
  ],
  apk: [
    (t) => (
      <Phone>
        <PageLines />
        <p className={`m-2 flex items-center justify-center gap-1 px-0.5 py-1.5 text-center text-[8px] ${press}`}>
          <FiDownload className="shrink-0" size={11} /> {t("install.draw.download")}
        </p>
      </Phone>
    ),
    (t) => (
      <Phone>
        <PageLines />
        <Menu icon={FiCheckCircle} items={t("install.draw.open")} />
      </Phone>
    ),
    (t) => (
      <Phone>
        <div className="space-y-2 p-2">
          {line("70%")}
          <div className={`flex items-center justify-between gap-1 p-1 ${press}`}>
            {t("install.draw.allow")}
            <span className="flex h-3 w-6 shrink-0 justify-end rounded-full bg-teal-700 p-0.5">
              <span className="h-2 w-2 rounded-full bg-white" />
            </span>
          </div>
          {line("90%")}
          {line("80%")}
        </div>
      </Phone>
    ),
    (t) => (
      <Phone>
        <div className="flex flex-1 flex-col justify-end">
          <div className="space-y-2 rounded-t-xl border-t border-slate-200 bg-slate-50 p-2">
            <p className="flex items-center gap-1.5">
              <LogoMark size={20} /> RHMS
            </p>
            <p className={`p-1 text-center ${press}`}>{t("install.draw.install")}</p>
          </div>
        </div>
      </Phone>
    ),
  ],
  computer: [
    () => (
      <Browser
        bar={
          <span className={`p-0.5 ${press}`}>
            <FiMonitor size={11} />
          </span>
        }
      >
        <div className="w-full space-y-2">
          <LogoMark size={22} />
          {line("80%")}
          {line("60%")}
        </div>
      </Browser>
    ),
    (t) => (
      <Browser bar={null}>
        <div className="w-full space-y-2 rounded-lg border border-slate-200 p-2 shadow-lg">
          <p className="flex items-center gap-1.5">
            <LogoMark size={20} /> RHMS
          </p>
          <p className={`p-1 text-center ${press}`}>{t("install.draw.install")}</p>
        </div>
      </Browser>
    ),
    () => (
      <div className="flex h-44 w-full max-w-56 flex-col overflow-hidden rounded-lg border-4 border-slate-700 bg-teal-50">
        <div className="m-3 mb-0 flex-1 space-y-2 rounded-t-md border border-slate-300 bg-white p-2">
          <LogoMark size={18} />
          {line("80%")}
          {line("60%")}
        </div>
        <div className="flex justify-center bg-slate-200 p-1.5">
          <span className={`p-1 ${press}`}>
            <LogoMark size={18} />
          </span>
        </div>
      </div>
    ),
  ],
};

/** kind: "iphone" | "android" | "apk" | "computer" */
export function InstallSteps({ kind }) {
  const { t } = useTranslation();
  const drawings = DRAWINGS[kind];
  return (
    <ol className={`grid gap-5 ${kind !== "computer" ? "grid-cols-2" : "grid-cols-1 min-[480px]:grid-cols-2"} ${drawings.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
      {drawings.map((draw, index) => (
        <li key={index} className="flex min-w-0 flex-col gap-3">
          <div aria-hidden="true" className="flex justify-center rounded-xl bg-surface-muted p-3">
            {draw(t)}
          </div>
          <p className="flex gap-2 text-sm text-fg-secondary">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-fg-inverse">{index + 1}</span>
            <span className="min-w-0 break-words">{t(`install.steps.${kind}.${index + 1}`)}</span>
          </p>
        </li>
      ))}
    </ol>
  );
}
