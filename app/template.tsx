/** Rejoué à chaque changement de page : simple fondu (CSS), sans JavaScript ni transform persistant. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-in">{children}</div>;
}
