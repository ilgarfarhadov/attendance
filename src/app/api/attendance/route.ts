import { NextRequest, NextResponse } from 'next/server';
import { getStudentAttendance } from '@/lib/googleSheets';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const contractNumber = searchParams.get('contract');

  if (!contractNumber) {
    return NextResponse.json(
      { error: 'Müqavilə nömrəsi daxil edilməlidir.' },
      { status: 400 }
    );
  }

  try {
    const data = await getStudentAttendance(contractNumber);

    if (!data) {
      return NextResponse.json(
        { error: 'Daxil edilən müqavilə nömrəsinə uyğun tələbə tapılmadı.' },
        { status: 404 }
      );
    }

    return NextResponse.json(data, {
      headers: {
        'Cache-Control': 's-maxage=900, stale-while-revalidate=60',
      },
    });

  } catch (error) {
    console.error('API Error:', error);
    return NextResponse.json(
      { error: 'Məlumatların çəkilməsində xəta baş verdi.' },
      { status: 500 }
    );
  }
}
