import { createClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"

// Endpoint para criar utilizador admin
// IMPORTANTE: Proteger este endpoint em produção!
export async function POST() {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    let userId: string | null = null

    // Método 1: Tentar usar admin client se tiver service key
    if (supabaseServiceKey) {
      try {
        const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
          auth: {
            autoRefreshToken: false,
            persistSession: false,
          },
        })

        // Verificar se já existe
        const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers()
        const existingUser = existingUsers?.users.find((u) => u.email === "lauzen551@gmail.com")

        if (existingUser) {
          userId = existingUser.id
          console.log("Utilizador já existe, atualizando perfil...")
        } else {
          // Criar novo utilizador
          const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
            email: "lauzen551@gmail.com",
            password: "Beto@guildo12",
            email_confirm: true,
            user_metadata: {
              nome: "Administrador",
            },
          })

          if (createError) {
            throw createError
          }

          if (!newUser.user) {
            throw new Error("Utilizador não foi criado")
          }

          userId = newUser.user.id
          console.log("Utilizador criado com sucesso via admin client:", userId)
        }

        // Atualizar perfil usando função SQL (security definer)
        const { error: rpcError } = await supabaseAdmin.rpc("ensure_admin_user_exists", {
          p_user_id: userId,
          p_email: "lauzen551@gmail.com",
          p_nome: "Administrador",
        })

        if (rpcError) {
          console.warn("Erro ao chamar função RPC, continuando...", rpcError)
        }

        return NextResponse.json({
          success: true,
          message: "Utilizador admin criado/atualizado com sucesso!",
          userId,
          email: "lauzen551@gmail.com",
          password: "Beto@guildo12",
          method: "admin_client",
        })
      } catch (adminError) {
        console.warn("Erro ao usar admin client, tentando método alternativo:", adminError)
        // Continuar para método alternativo
      }
    }

    // Método 2: Usar signup normal (anon client)
    const supabaseAnon = createClient(supabaseUrl, supabaseAnonKey)

    // Tentar fazer signup
    const { data: signupData, error: signupError } = await supabaseAnon.auth.signUp({
      email: "lauzen551@gmail.com",
      password: "Beto@guildo12",
      options: {
        data: {
          nome: "Administrador",
        },
        emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}/admin`,
      },
    })

    if (signupError) {
      // Se o erro for "already registered", tentar fazer login para obter o user ID
      if (
        signupError.message.includes("already registered") ||
        signupError.message.includes("already exists") ||
        signupError.message.includes("User already registered")
      ) {
        const { data: loginData, error: loginError } = await supabaseAnon.auth.signInWithPassword({
          email: "lauzen551@gmail.com",
          password: "Beto@guildo12",
        })

        if (loginError || !loginData.user) {
          return NextResponse.json(
            {
              error: "Utilizador já existe mas não foi possível fazer login",
              details: loginError?.message || "Erro desconhecido",
              suggestion:
                "Tente fazer login manualmente em /login ou redefina a senha no Supabase Dashboard (Authentication > Users)",
            },
            { status: 400 }
          )
        }

        userId = loginData.user.id
      } else {
        return NextResponse.json(
          {
            error: "Erro ao criar utilizador",
            details: signupError.message,
            suggestion: "Verifique as configurações do Supabase Auth ou tente criar manualmente no Dashboard",
          },
          { status: 500 }
        )
      }
    } else if (signupData.user) {
      userId = signupData.user.id
    } else {
      return NextResponse.json(
        {
          error: "Não foi possível criar ou encontrar o utilizador",
          suggestion: "Tente criar manualmente no Supabase Dashboard",
        },
        { status: 500 }
      )
    }

    // Tentar atualizar o perfil usando função SQL
    const { error: updateError } = await supabaseAnon.rpc("ensure_admin_user_exists", {
      p_user_id: userId,
      p_email: "lauzen551@gmail.com",
      p_nome: "Administrador",
    })

    if (updateError) {
      // Se a função não existir ou falhar, retornar instruções para fazer manualmente
      return NextResponse.json(
        {
          success: true,
          message: "Utilizador criado no auth, mas precisa atualizar o perfil manualmente",
          userId,
          email: "lauzen551@gmail.com",
          password: "Beto@guildo12",
          method: "signup_alternative",
          sqlInstruction: `Execute no SQL Editor do Supabase:\n\nSELECT public.ensure_admin_user_exists('${userId}'::uuid, 'lauzen551@gmail.com', 'Administrador');\n\nOU\n\nUPDATE public.users SET role = 'platform_admin', email_verified = true WHERE id = '${userId}';\n\nOU\n\nINSERT INTO public.users (id, nome, email, role, email_verified)\nVALUES ('${userId}', 'Administrador', 'lauzen551@gmail.com', 'platform_admin', true)\nON CONFLICT (id) DO UPDATE\nSET role = 'platform_admin', email_verified = true;`,
        },
        { status: 200 }
      )
    }

    return NextResponse.json({
      success: true,
      message: "Utilizador admin criado/atualizado com sucesso!",
      userId,
      email: "lauzen551@gmail.com",
      password: "Beto@guildo12",
      method: "signup_alternative",
    })
  } catch (error) {
    console.error("Erro inesperado:", error)
    const errorMessage = error instanceof Error ? error.message : "Unknown error"

    return NextResponse.json(
      {
        error: "Erro ao criar utilizador admin",
        details: errorMessage,
        suggestion:
          "Verifique se a Service Role Key está configurada em .env.local ou execute o SQL manualmente no Supabase Dashboard",
      },
      { status: 500 }
    )
  }
}
