import { DbConnectionBuilder } from "spacetimedb";
import { schema, table, t, SenderError } from "spacetimedb/server";

const user = table(
  { name: "user", public: true },
  {
    identity: t.identity().primaryKey(),
    name: t.string().optional(),
    online: t.bool(),
  },
);

const message = table(
  { name: "message", public: true },
  {
    sender: t.identity(),
    sent: t.timestamp(),
    text: t.string(),
  },
);

const spacetimedb = schema({ user, message });
export default spacetimedb;

export const init = spacetimedb.init((_ctx) => {
  // Called when the module is initially published
});

// setting online status for user on connect for now
export const onConnect = spacetimedb.clientConnected((ctx) => {
  const user = ctx.db.user.identity.find(ctx.sender);
  if (user) {
    ctx.db.user.identity.update({ ...user, online: true });
  } else {
    ctx.db.user.insert({
      identity: ctx.sender,
      name: undefined,
      online: true,
    });
  }
});

export const onDisconnect = spacetimedb.clientDisconnected((ctx) => {
  // Called every time a client disconnects
  const user = ctx.db.user.identity.find(ctx.sender);
  if (user) {
    ctx.db.user.identity.update({ ...user, online: false });
  } else {
    console.warn(`Disconnect event for unknown user with id: ${ctx.sender}`);
  }
});

function validateName(name: string) {
  if (!name) {
    throw new SenderError("Name cannot be empty");
  }
}

function validateMessage(text: string) {
  if (!text) {
    throw new SenderError("Message body cannot be empty");
  }
}

export const set_name = spacetimedb.reducer(
  { name: t.string() },
  (_ctx, { name }) => {
    validateName(name);
    const user = _ctx.db.user.identity.find(_ctx.sender);
    if (!user) {
      throw new SenderError("Cannot set name for unknown user");
    }
    _ctx.db.user.identity.update({ ...user, name });
  },
);

export const send_message = spacetimedb.reducer(
  { text: t.string() },
  (ctx, { text }) => {
    validateMessage(text);
    console.info(`User ${ctx.sender}: ${text}`);
    ctx.db.message.insert({
      sender: ctx.sender,
      text,
      sent: ctx.timestamp,
    });
  },
);
