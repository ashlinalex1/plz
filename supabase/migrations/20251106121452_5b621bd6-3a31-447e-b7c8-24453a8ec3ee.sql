-- Create user role enum
CREATE TYPE user_role AS ENUM ('student', 'parent', 'teacher');

-- Profiles table (extends auth.users)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role user_role NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Students table
CREATE TABLE public.students (
  id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  usn TEXT UNIQUE NOT NULL,
  class TEXT NOT NULL,
  department TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Parents table
CREATE TABLE public.parents (
  id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  phone TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Teachers table
CREATE TABLE public.teachers (
  id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  teacher_code TEXT UNIQUE NOT NULL,
  department TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Parent-Student linking table
CREATE TABLE public.parent_student (
  parent_id UUID REFERENCES public.parents(id) ON DELETE CASCADE,
  student_id UUID REFERENCES public.students(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT parent_student_pk PRIMARY KEY (parent_id, student_id)
);

-- Classes table
CREATE TABLE public.classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  teacher_id UUID REFERENCES public.teachers(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enrollments table
CREATE TABLE public.enrollments (
  student_id UUID REFERENCES public.students(id) ON DELETE CASCADE,
  class_id UUID REFERENCES public.classes(id) ON DELETE CASCADE,
  enrolled_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (student_id, class_id)
);

-- Performance/grades table
CREATE TABLE public.performance (
  id BIGSERIAL PRIMARY KEY,
  student_id UUID REFERENCES public.students(id) ON DELETE CASCADE NOT NULL,
  subject TEXT NOT NULL,
  marks INT CHECK (marks BETWEEN 0 AND 100),
  attendance NUMERIC CHECK (attendance BETWEEN 0 AND 100),
  remarks TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Row Level Security on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parent_student ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.performance ENABLE ROW LEVEL SECURITY;

-- Helper function to get current user ID
CREATE OR REPLACE FUNCTION auth_uid() 
RETURNS UUID 
LANGUAGE SQL 
STABLE 
AS $$ 
  SELECT COALESCE(
    NULLIF(current_setting('request.jwt.claim.sub', true), ''),
    '00000000-0000-0000-0000-000000000000'
  )::UUID 
$$;

-- RLS Policies for profiles
CREATE POLICY "profiles_select_self" 
ON public.profiles FOR SELECT 
USING (id = auth_uid());

CREATE POLICY "profiles_insert_self" 
ON public.profiles FOR INSERT 
WITH CHECK (id = auth_uid());

-- RLS Policies for students
CREATE POLICY "students_select_scoped" 
ON public.students FOR SELECT 
USING (
  id = auth_uid()
  OR EXISTS (
    SELECT 1 FROM public.parent_student ps 
    WHERE ps.student_id = students.id AND ps.parent_id = auth_uid()
  )
  OR EXISTS (
    SELECT 1 FROM public.enrollments e
    JOIN public.classes c ON c.id = e.class_id
    WHERE e.student_id = students.id AND c.teacher_id = auth_uid()
  )
);

CREATE POLICY "students_insert_self" 
ON public.students FOR INSERT 
WITH CHECK (id = auth_uid());

-- RLS Policies for parents
CREATE POLICY "parents_select_self" 
ON public.parents FOR SELECT 
USING (id = auth_uid());

CREATE POLICY "parents_insert_self" 
ON public.parents FOR INSERT 
WITH CHECK (id = auth_uid());

-- RLS Policies for teachers
CREATE POLICY "teachers_select_self" 
ON public.teachers FOR SELECT 
USING (id = auth_uid());

CREATE POLICY "teachers_insert_self" 
ON public.teachers FOR INSERT 
WITH CHECK (id = auth_uid());

-- RLS Policies for parent_student
CREATE POLICY "parent_student_select_own" 
ON public.parent_student FOR SELECT 
USING (parent_id = auth_uid() OR student_id = auth_uid());

CREATE POLICY "parent_student_insert_by_parent" 
ON public.parent_student FOR INSERT 
WITH CHECK (parent_id = auth_uid());

-- RLS Policies for classes
CREATE POLICY "classes_select_enrolled_or_teacher" 
ON public.classes FOR SELECT 
USING (
  teacher_id = auth_uid()
  OR EXISTS (
    SELECT 1 FROM public.enrollments e 
    WHERE e.class_id = classes.id AND e.student_id = auth_uid()
  )
);

CREATE POLICY "classes_insert_by_teacher" 
ON public.classes FOR INSERT 
WITH CHECK (teacher_id = auth_uid());

CREATE POLICY "classes_update_by_teacher" 
ON public.classes FOR UPDATE 
USING (teacher_id = auth_uid());

-- RLS Policies for enrollments
CREATE POLICY "enrollments_select_scoped" 
ON public.enrollments FOR SELECT 
USING (
  student_id = auth_uid()
  OR EXISTS (
    SELECT 1 FROM public.classes c 
    WHERE c.id = enrollments.class_id AND c.teacher_id = auth_uid()
  )
  OR EXISTS (
    SELECT 1 FROM public.parent_student ps 
    WHERE ps.student_id = enrollments.student_id AND ps.parent_id = auth_uid()
  )
);

CREATE POLICY "enrollments_insert_by_teacher" 
ON public.enrollments FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.classes c 
    WHERE c.id = enrollments.class_id AND c.teacher_id = auth_uid()
  )
);

-- RLS Policies for performance
CREATE POLICY "performance_select_scoped" 
ON public.performance FOR SELECT 
USING (
  student_id = auth_uid()
  OR EXISTS (
    SELECT 1 FROM public.parent_student ps 
    WHERE ps.student_id = performance.student_id AND ps.parent_id = auth_uid()
  )
  OR EXISTS (
    SELECT 1 FROM public.enrollments e
    JOIN public.classes c ON c.id = e.class_id
    WHERE e.student_id = performance.student_id AND c.teacher_id = auth_uid()
  )
);

CREATE POLICY "performance_insert_by_teacher" 
ON public.performance FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.enrollments e
    JOIN public.classes c ON c.id = e.class_id
    WHERE e.student_id = performance.student_id AND c.teacher_id = auth_uid()
  )
);

CREATE POLICY "performance_update_by_teacher" 
ON public.performance FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 FROM public.enrollments e
    JOIN public.classes c ON c.id = e.class_id
    WHERE e.student_id = performance.student_id AND c.teacher_id = auth_uid()
  )
);

-- Indexes for better performance
CREATE INDEX idx_parent_student_parent ON public.parent_student(parent_id);
CREATE INDEX idx_parent_student_student ON public.parent_student(student_id);
CREATE INDEX idx_enrollments_student ON public.enrollments(student_id);
CREATE INDEX idx_enrollments_class ON public.enrollments(class_id);
CREATE INDEX idx_performance_student ON public.performance(student_id);
CREATE INDEX idx_classes_teacher ON public.classes(teacher_id);