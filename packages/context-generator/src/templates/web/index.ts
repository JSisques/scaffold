import { appRouteEdit, i18nEdit, notFoundEdits } from "../../output/edits.ts";
import { importAll, type IBody } from "../../output/imports.ts";
import type { IRepository } from "../../input/repository.ts";
import type { IGeneration, IModel, WebClient } from "../../model/model.ts";
import { apiFiles } from "./api.ts";
import { toWebContext } from "./context.ts";
import { dialogFiles } from "./dialogs.ts";
import { e2eFiles } from "./e2e.ts";
import { formFiles } from "./form.ts";
import { hookFiles } from "./hooks.ts";
import { screenFiles, screenModule } from "./screen.ts";
import { E2E_SYMBOLS, webSymbols } from "./symbols.ts";
import { tableFiles } from "./table.ts";
import { textFiles } from "./texts.ts";
import { utilFiles } from "./utils.ts";

/**
 * The files of a context of the web app, which uses `client`, its test in a
 * browser, and the edits of the files that exist.
 */
export function webTemplates(
  model: IModel,
  client: WebClient,
  { e2e }: Pick<IRepository, "e2e">,
): IGeneration {
  const context = toWebContext(model, client);
  const { entity, plural } = context;
  const bodies: IBody[] = [
    ...apiFiles(context),
    ...hookFiles(context),
    ...utilFiles(context),
    ...formFiles(context),
    ...tableFiles(context),
    ...dialogFiles(context),
    ...screenFiles(context),
  ];
  return {
    files: [
      ...importAll(bodies, webSymbols(context)),
      ...textFiles(context),
      ...(e2e ? importAll(e2eFiles(context), E2E_SYMBOLS) : []),
    ],
    edits: [
      appRouteEdit(
        plural.kebab,
        `${entity.pascal}ListScreen`,
        screenModule(context),
      ),
      i18nEdit(context.context),
      ...(context.finds ? notFoundEdits(entity.constant, entity.words) : []),
    ],
  };
}
