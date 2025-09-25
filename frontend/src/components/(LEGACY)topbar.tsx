//DEPRECIATED
import { Button } from "@/components/ui/button";

export default function Topbar() {
  return (
    <header className="h-14 sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-black/5 flex items-center px-4">
      <div className="w-8 h-8 rounded-full grid place-items-center bg-black/5">🙂</div>
      <div className="flex-1" />
      <Button variant="ghost" size="icon" aria-label="Notifications">🔔</Button>
      <Button variant="ghost" size="icon" aria-label="Menu">
        <span className="sr-only">Menu</span>
        <div className="space-y-0.5">
          <div className="w-4 h-0.5 bg-black rounded" />
          <div className="w-4 h-0.5 bg-black rounded" />
          <div className="w-4 h-0.5 bg-black rounded" />
        </div>
      </Button>
    </header>
  );
}
