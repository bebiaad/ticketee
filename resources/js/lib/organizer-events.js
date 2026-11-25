// Events come from Supabase via the shared Inertia prop `events`
// (published/closed events + the viewer's own drafts). SharedEventsLayout
// copies that prop here before each page renders, so the many helpers that
// call getEvents() synchronously keep working. Saving and deleting go
// through Laravel (see EventFormPage and EventSayaPage).
let sharedEvents = [];

export function setSharedEvents(events) {
    sharedEvents = Array.isArray(events) ? events : [];
}

export function getEvents() {
    return sharedEvents;
}
