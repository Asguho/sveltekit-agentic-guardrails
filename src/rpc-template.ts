export const rpcTemplate = `import {
  getRequestEvent,
  command as kitCommand,
  form as kitForm,
  query as kitQuery,
} from "$app/server";
import type {
  RemoteCommand,
  RemoteForm,
  RemoteFormInput,
  RemoteFormInvalidField,
  RemoteQueryFunction,
} from "$app/server";
import type { StandardSchemaV1 } from "@standard-schema/spec";
import type { Cookies, RequestEvent } from "@sveltejs/kit";
export { prerender } from "$app/server";

type Result<T> = T | Promise<T>;
type Context = {
  readonly request: Request;
  readonly locals: App.Locals;
  readonly getClientAddress: RequestEvent["getClientAddress"];
  readonly fetch: RequestEvent["fetch"];
  readonly cookies: Readonly<Cookies>;
};
type QueryContext = Omit<Context, "cookies"> & {
  readonly cookies: Readonly<Pick<Cookies, "get" | "getAll">>;
};

type Input<S> = { readonly input: S };
type Handler<C, T> = (context: C) => Result<T>;
type Validated<S extends StandardSchemaV1, C, T> = (
  data: StandardSchemaV1.InferOutput<S>,
  context: C,
) => Result<T>;

export function query<T>(run: Handler<QueryContext, T>): RemoteQueryFunction<void, T>;
export function query<S extends StandardSchemaV1, T>(
  options: Input<S>,
  run: Validated<S, QueryContext, T>,
): RemoteQueryFunction<StandardSchemaV1.InferInput<S>, T, StandardSchemaV1.InferOutput<S>>;
export function query<S extends StandardSchemaV1, T>(
  ...args: readonly [Handler<QueryContext, T>] | readonly [Input<S>, Validated<S, QueryContext, T>]
) {
  if (args.length === 1) {
    return kitQuery(() => args[0](getRequestEvent()));
  }
  const [{ input }, run] = args;
  return kitQuery(input, (data) => run(data, getRequestEvent()));
}

export function command<T>(run: Handler<Context, T>): RemoteCommand<void, T>;
export function command<S extends StandardSchemaV1, T>(
  options: Input<S>,
  run: Validated<S, Context, T>,
): RemoteCommand<StandardSchemaV1.InferInput<S>, T>;
export function command<S extends StandardSchemaV1, T>(
  ...args: readonly [Handler<Context, T>] | readonly [Input<S>, Validated<S, Context, T>]
) {
  if (args.length === 1) {
    return kitCommand(() => args[0](getRequestEvent()));
  }
  const [{ input }, run] = args;
  return kitCommand(input, (data) => run(data, getRequestEvent()));
}
type FormSchema = StandardSchemaV1<RemoteFormInput, object>;
type FormHandler<S extends FormSchema, T> = (
  data: StandardSchemaV1.InferOutput<S>,
  context: Context & { readonly issue: RemoteFormInvalidField<StandardSchemaV1.InferInput<S>> },
) => Result<T>;

const validatedForm: <S extends FormSchema, T>(
  schema: S,
  run: (
    data: StandardSchemaV1.InferOutput<S>,
    issue: RemoteFormInvalidField<StandardSchemaV1.InferInput<S>>,
  ) => Result<T>,
) => RemoteForm<StandardSchemaV1.InferInput<S>, T> = kitForm;

export function form<T>(run: Handler<Context, T>): RemoteForm<void, T>;
export function form<S extends FormSchema, T>(
  options: Input<S>,
  run: FormHandler<S, T>,
): RemoteForm<StandardSchemaV1.InferInput<S>, T>;
export function form<S extends FormSchema, T>(
  ...args: readonly [Handler<Context, T>] | readonly [Input<S>, FormHandler<S, T>]
) {
  if (args.length === 1) {
    return kitForm(() => args[0](getRequestEvent()));
  }
  const [{ input }, run] = args;
  return validatedForm(input, (data, issue) => run(data, { ...getRequestEvent(), issue }));
}
`;
