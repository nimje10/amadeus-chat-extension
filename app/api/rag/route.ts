import { NextResponse } from "next/server"

const RAG_API_URL = "https://amadeus-rag-api-production.up.railway.app/api/rag/"

export const maxDuration = 30

export async function POST(req: Request) {
  try {
    // Parse and validate request body
    let body
    try {
      body = await req.json()
    } catch (e) {
      console.error("Failed to parse request body:", e)
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 })
    }

    if (!body.query) {
      console.error("Missing query in request:", body)
      return NextResponse.json({ error: "Query is required" }, { status: 400 })
    }

    console.log("Sending request to RAG API:", {
      url: RAG_API_URL,
      body: body,
    })

    // Make request to RAG API
    const response = await fetch(RAG_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    })

    const responseText = await response.text()
    console.log("Raw RAG API response:", responseText)

    // Handle non-200 responses
    if (!response.ok) {
      console.error("RAG API error response:", {
        status: response.status,
        statusText: response.statusText,
        body: responseText,
      })
      return NextResponse.json(
        {
          error: `RAG API responded with status: ${response.status}`,
          details: responseText,
        },
        { status: response.status },
      )
    }

    // Parse and validate response
    let data
    try {
      data = JSON.parse(responseText)
    } catch (e) {
      console.error("Failed to parse RAG API response:", e)
      return NextResponse.json(
        {
          error: "Invalid JSON response from RAG API",
          details: responseText,
        },
        { status: 502 },
      )
    }

    // Validate response structure
    if (!data || typeof data.answer !== "string") {
      console.error("Invalid response format from RAG API:", data)
      return NextResponse.json(
        {
          error: "Invalid response format from RAG API",
          details: data,
        },
        { status: 502 },
      )
    }

    // Normalize and return response
    const normalizedAnswer = {
      ...data,
      answer: data.answer.replace(/\n\s*\n/g, "\n").trim(),
    }

    return NextResponse.json(normalizedAnswer)
  } catch (error) {
    // Log the full error details
    console.error("RAG API Error:", {
      error,
      message: error instanceof Error ? error.message : "Unknown error",
      stack: error instanceof Error ? error.stack : undefined,
      url: RAG_API_URL,
    })

    // Return a more detailed error response
    return NextResponse.json(
      {
        error: "Failed to process request",
        details: error instanceof Error ? error.message : String(error),
        timestamp: new Date().toISOString(),
      },
      { status: 500 },
    )
  }
}

