/**
 * ERP Agent application root.
 * Retains the Oracle JET VDOM bootstrap and signals when the app is ready.
 */
import { registerCustomElement } from "ojs/ojvcomponent";
import { h } from "preact";
import { useEffect } from "preact/hooks";
import Context = require("ojs/ojcontext");
import { Content } from "./content/index";

type Props = Readonly<{ appName?: string }>;

export const App = registerCustomElement("app-root", ({ appName = "ERP Agent" }: Props) => {
  useEffect(() => {
    Context.getPageContext().getBusyContext().applicationBootstrapComplete();
  }, []);

  return <div id="appContainer" class="erp-app"><Content appName={appName} /></div>;
});
