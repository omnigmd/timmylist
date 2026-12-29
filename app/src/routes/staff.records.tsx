import { Link, Outlet, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useList } from "../lib/url";
import { ListTabs } from "../components/aredl";
import { Panel, listParam } from "../components/staff/parts";
import { ScrollArea } from "../components/ui/scroll";

export const Route = createFileRoute("/staff/records")({ component: RecordsLayout });
function RecordsLayout() {
  const [list] = useList(), nav = useNavigate();
  return (
    <Panel>
      <ScrollArea className="w-full p-4 lg:h-[calc(100vh-150px)]">
        <div className="flex flex-col xl:flex-row xl:justify-between items-center my-2 gap-2">
          <div className="flex flex-col xl:flex-row items-center gap-2">
            <div className="flex items-center gap-2"><Link to="/staff/records" search={listParam(list)}><h1 className="text-secondary-foreground hover:text-secondary-light transition-colors">Records</h1></Link></div>
            <ListTabs plain value={list} onChange={(m) => nav({ to: "/staff/records", search: listParam(m) })} />
          </div>
        </div>
        <Outlet />
      </ScrollArea>
    </Panel>
  );
}
