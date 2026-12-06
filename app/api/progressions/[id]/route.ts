import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function PUT(req: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const body = await req.json();
    const { name, category, chords } = body;

    if (!id || !name?.trim() || !Array.isArray(chords) || chords.length === 0) {
      return NextResponse.json({ error: 'Faltan campos obligatorios' }, { status: 400 });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const updated = await (prisma as any).customProgression.update({
      where: { id },
      data: {
        name: name.trim(),
        category: category || 'Personalizada',
        chordsJson: chords,
      },
    });

    return NextResponse.json(updated, { status: 200 });
  } catch (error: any) {
    if (error?.code === 'P2025') {
      return NextResponse.json({ error: 'Progresión no encontrada' }, { status: 404 });
    }
    console.error('Error al actualizar progresión:', error);
    return NextResponse.json({ error: 'Error al actualizar progresión' }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: 'ID de progresión requerido' }, { status: 400 });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (prisma as any).customProgression.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, id });
  } catch (error: any) {
    if (error?.code === 'P2025') {
      return NextResponse.json({ success: true, id: (await params).id, notFoundInDb: true });
    }
    console.error('Error al eliminar progresión:', error);
    return NextResponse.json({ error: 'Error al eliminar progresión' }, { status: 500 });
  }
}
