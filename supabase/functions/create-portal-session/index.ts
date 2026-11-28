import Stripe from 'npm:stripe@14'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { synchroniserCourrielStripe } from '../_shared/stripeCourriel.ts'
import { langueDe, localeStripe, localesClientStripe } from '../_shared/langue.ts'

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!)
// Retour sur la page d'où le portail est ouvert. Adresse par défaut si APP_URL manque.
const APP_URL = (Deno.env.get('APP_URL') || 'https://adjuvet.app').replace(/\/+$/, '')
const RETURN_URL = `${APP_URL}/abonnement`

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, content-type',
      },
    })
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    const authHeader = req.headers.get('Authorization')
    if (!authHeader) throw new Error('Non autorisé')

    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    if (authError || !user) throw new Error('Non autorisé')

    const { data: profile } = await supabase
      .from('profiles')
      .select('stripe_customer_id')
      .eq('id', user.id)
      .single()

    if (!profile?.stripe_customer_id) throw new Error('Aucun abonnement actif trouvé.')

    // Le portail affiche le courriel du client Stripe : il doit suivre celui du compte.
    if (user.email) {
      await synchroniserCourrielStripe(stripe, profile.stripe_customer_id, user.email)
        .catch((erreur) => console.error('Synchronisation du courriel Stripe :', erreur))
    }

    // Portail et futurs reçus Stripe dans la langue de l'app.
    const langue = await langueDe(supabase, user.id)
    await stripe.customers.update(profile.stripe_customer_id, { preferred_locales: localesClientStripe(langue) })
      .catch((erreur) => console.error('Langue du client Stripe :', erreur))
    const session = await stripe.billingPortal.sessions.create({
      customer: profile.stripe_customer_id,
      return_url: RETURN_URL,
      locale: localeStripe(langue),
    })

    return new Response(JSON.stringify({ url: session.url }), {
      status: 200,
      headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 400,
      headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' },
    })
  }
})