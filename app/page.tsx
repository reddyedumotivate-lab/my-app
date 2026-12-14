// app/page.tsx
import { Suspense } from 'react'
import Link from 'next/link'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'

type Note = {
  id: string
  title: string
  content: string | null
  created_at: string
}

type SearchParams = Promise<{ q?: string }>

async function signout() {
  'use server'

  const supabase = await createClient()
  await supabase.auth.signOut()

  revalidatePath('/', 'layout')
  redirect('/login')
}

async function addNote(formData: FormData) {
  'use server'

  const supabase = await createClient()
  const title = (formData.get('title') as string | null)?.trim()
  const content = (formData.get('content') as string | null)?.trim() || null

  if (!title) {
    return
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { error } = await supabase.from('notes').insert({
    title,
    content,
    user_id: user.id,
  })

  if (error) {
    throw new Error(error.message)
  }

  revalidatePath('/')
}

async function updateNote(formData: FormData) {
  'use server'

  const supabase = await createClient()
  const id = formData.get('id') as string | null
  const title = (formData.get('title') as string | null)?.trim()
  const content = (formData.get('content') as string | null)?.trim() || null

  if (!id || !title) {
    return
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { error } = await supabase
    .from('notes')
    .update({
      title,
      content,
    })
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) {
    throw new Error(error.message)
  }

  revalidatePath('/')
}

async function deleteNote(formData: FormData) {
  'use server'

  const supabase = await createClient()
  const id = formData.get('id') as string | null

  if (!id) {
    return
  }

  const { error } = await supabase.from('notes').delete().eq('id', id)

  if (error) {
    throw new Error(error.message)
  }

  revalidatePath('/')
}

async function NotesDashboard({ searchParams }: { searchParams:SearchParams }) {
  const{ q } = await searchParams
  const query = q?.trim() || ''
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  let notesQuery = supabase
    .from('notes')
    .select('id, title, content, created_at')
    .order('created_at', { ascending: false })

    if (query) {
      notesQuery = notesQuery.or(`title.ilike.%${query}%,content.ilike.%${query}%`)
    }
  const { data: notes,error } = await notesQuery

  const typedNotes = (notes ?? []) as Note[]

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between border-b pb-4">
        <h1 className="text-xl font-bold tracking-tight text-gray-900">Notes</h1>

        {user ? (
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-700">
              Logged in as: {user.email}
            </span>
            <form action={signout}>
              <button
                type="submit"
                className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Sign Out
              </button>
            </form>
          </div>
        ) : (
          <Link
            href="/login"
            className="rounded-md bg-black px-3 py-1.5 text-sm font-medium text-white hover:bg-gray-800"
          >
            Log In
          </Link>
        )}
      </header> 

{user && (
<form method="GET" className="flex gap-2">
 <input
   name="q"
   type="search"
   defaultValue={query}
   placeholder="Search notes..."
   className="block w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-black focus:outline-none focus:ring-1 focus:ring-black"
  />
  <button
    type="submit"
    className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
  >
Search
</button>
{query && (
  <Link
   href="/"
   className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
 >
Clear
</Link>
)}
</form>
)}

      {error ? (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-600">
          Failed to load notes: {error.message}
        </p>
      ) : typedNotes.length === 0 ? (
        <p className="text-sm text-gray-500">
          No notes yet. Add one above to get started.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {typedNotes.map((note) => (
            <li
              key={note.id}
              className="rounded-lg border bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-semibold text-gray-900">{note.title}</h2>
                  {note.content && (
                    <p className="mt-1 text-sm text-gray-600">{note.content}</p>
                  )}
                  <p className="mt-2 text-xs text-gray-400">
                    {new Date(note.created_at).toLocaleDateString()}
                  </p>
                </div>

                <form action={deleteNote}>
                  <input type="hidden" name="id" value={note.id} />
                  <button
                    type="submit"
                    className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    Delete
                  </button>
                </form>
              </div>

              <details className="mt-3 border-t pt-3">
                <summary className="cursor-pointer text-xs font-medium text-gray-600 hover:text-gray-900">
                  Edit Note
                </summary>

                <form action={updateNote} className="mt-3 space-y-3">
                  <input type="hidden" name="id" value={note.id} />

                  <div>
                    <label
                      htmlFor={`title-${note.id}`}
                      className="block text-xs font-medium text-gray-700"
                    >
                      Title
                    </label>
                    <input
                      id={`title-${note.id}`}
                      name="title"
                      type="text"
                      required
                      defaultValue={note.title}
                      className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm shadow-sm focus:border-black focus:outline-none focus:ring-1 focus:ring-black"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`content-${note.id}`}
                      className="block text-xs font-medium text-gray-700"
                    >
                      Content
                    </label>
                    <textarea
                      id={`content-${note.id}`}
                      name="content"
                      rows={2}
                      defaultValue={note.content ?? ''}
                      className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm shadow-sm focus:border-black focus:outline-none focus:ring-1 focus:ring-black"
                    />
                  </div>

                  <button
                    type="submit"
                    className="rounded-md bg-black px-3 py-1.5 text-xs font-medium text-white hover:bg-gray-800"
                  >
                    Save Changes
                  </button>
                </form>
              </details>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function HomePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="mx-auto min-h-screen max-w-4xl space-y-6 px-4 py-8">
      <form
        action={addNote}
        className="space-y-3 rounded-lg border bg-white p-4 shadow-sm"
      >
        <div>
          <label
            htmlFor="title"
            className="block text-sm font-medium text-gray-700"
          >
            Note Title
          </label>
          <input
            id="title"
            name="title"
            type="text"
            required
            placeholder="Quick reminder..."
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-black focus:outline-none focus:ring-1 focus:ring-black"
          />
        </div>

        <div>
          <label
            htmlFor="content"
            className="block text-sm font-medium text-gray-700"
          >
            Details (optional)
          </label>
          <textarea
            id="content"
            name="content"
            rows={2}
            placeholder="Add details..."
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-black focus:outline-none focus:ring-1 focus:ring-black"
          />
        </div>

        <button
          type="submit"
          className="rounded-md bg-black px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
        >
          Add Note
        </button>
      </form>

      <Suspense
        fallback={
          <p className="text-sm text-gray-400">Loading dashboard...</p>
        }
      >
        <NotesDashboard searchParams={searchParams} />
      </Suspense>
    </main>
  )
}