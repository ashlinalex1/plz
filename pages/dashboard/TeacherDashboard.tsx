import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus, BookOpen, Users, FileText } from "lucide-react";
import { toast } from "sonner";

interface ClassInfo {
  id: string;
  name: string;
  studentCount: number;
}

interface Student {
  id: string;
  usn: string;
  full_name: string;
  class: string;
  department: string;
}

const TeacherDashboard = () => {
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [selectedClass, setSelectedClass] = useState<ClassInfo | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [createClassOpen, setCreateClassOpen] = useState(false);
  const [addPerformanceOpen, setAddPerformanceOpen] = useState(false);
  const [newClassName, setNewClassName] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [performanceData, setPerformanceData] = useState({
    subject: "",
    marks: "",
    attendance: "",
    remarks: "",
  });
  const [isAddingPerformance, setIsAddingPerformance] = useState(false);

  useEffect(() => {
    fetchClasses();
  }, []);

  useEffect(() => {
    if (selectedClass) {
      fetchClassStudents(selectedClass.id);
    }
  }, [selectedClass]);

  const fetchClasses = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: classesData, error } = await supabase
        .from("classes")
        .select("id, name")
        .eq("teacher_id", user.id);

      if (error) throw error;

      // Get student count for each class
      const classesWithCount = await Promise.all(
        (classesData || []).map(async (cls) => {
          const { count } = await supabase
            .from("enrollments")
            .select("*", { count: "exact", head: true })
            .eq("class_id", cls.id);
          
          return {
            ...cls,
            studentCount: count || 0,
          };
        })
      );

      setClasses(classesWithCount);
      if (classesWithCount.length > 0 && !selectedClass) {
        setSelectedClass(classesWithCount[0]);
      }
    } catch (error: any) {
      console.error("Error fetching classes:", error);
      toast.error("Failed to load classes");
    } finally {
      setIsLoading(false);
    }
  };

  const fetchClassStudents = async (classId: string) => {
    try {
      const { data, error } = await supabase
        .from("enrollments")
        .select(`
          student_id,
          students (
            id,
            usn,
            class,
            department,
            profiles (full_name)
          )
        `)
        .eq("class_id", classId);

      if (error) throw error;

      const studentsData = data?.map((enrollment: any) => ({
        id: enrollment.students.id,
        usn: enrollment.students.usn,
        full_name: enrollment.students.profiles?.full_name || "Unknown",
        class: enrollment.students.class,
        department: enrollment.students.department,
      })) || [];

      setStudents(studentsData);
    } catch (error: any) {
      console.error("Error fetching students:", error);
      toast.error("Failed to load students");
    }
  };

  const handleCreateClass = async () => {
    if (!newClassName.trim()) {
      toast.error("Please enter a class name");
      return;
    }

    setIsCreating(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase.from("classes").insert({
        name: newClassName.trim(),
        teacher_id: user.id,
      });

      if (error) throw error;

      toast.success("Class created successfully!");
      setCreateClassOpen(false);
      setNewClassName("");
      fetchClasses();
    } catch (error: any) {
      console.error("Error creating class:", error);
      toast.error("Failed to create class");
    } finally {
      setIsCreating(false);
    }
  };

  const handleAddPerformance = async () => {
    if (!selectedStudentId || !performanceData.subject || !performanceData.marks || !performanceData.attendance) {
      toast.error("Please fill in all required fields");
      return;
    }

    setIsAddingPerformance(true);
    try {
      const { error } = await supabase.from("performance").insert({
        student_id: selectedStudentId,
        subject: performanceData.subject,
        marks: parseInt(performanceData.marks),
        attendance: parseFloat(performanceData.attendance),
        remarks: performanceData.remarks || null,
      });

      if (error) throw error;

      toast.success("Performance record added successfully!");
      setAddPerformanceOpen(false);
      setSelectedStudentId("");
      setPerformanceData({ subject: "", marks: "", attendance: "", remarks: "" });
    } catch (error: any) {
      console.error("Error adding performance:", error);
      toast.error("Failed to add performance record");
    } finally {
      setIsAddingPerformance(false);
    }
  };

  if (isLoading) {
    return (
      <DashboardLayout requiredRole="teacher">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout requiredRole="teacher">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold">Teacher Dashboard</h2>
            <p className="text-muted-foreground">Manage your classes and student performance</p>
          </div>

          <div className="flex gap-2">
            <Dialog open={createClassOpen} onOpenChange={setCreateClassOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="w-4 h-4 mr-2" />
                  Create Class
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create New Class</DialogTitle>
                  <DialogDescription>
                    Add a new class that you'll be teaching
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="className">Class Name</Label>
                    <Input
                      id="className"
                      placeholder="e.g., Data Structures - Section A"
                      value={newClassName}
                      onChange={(e) => setNewClassName(e.target.value)}
                      disabled={isCreating}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button onClick={handleCreateClass} disabled={isCreating}>
                    {isCreating ? "Creating..." : "Create Class"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {selectedClass && students.length > 0 && (
              <Dialog open={addPerformanceOpen} onOpenChange={setAddPerformanceOpen}>
                <DialogTrigger asChild>
                  <Button variant="secondary">
                    <FileText className="w-4 h-4 mr-2" />
                    Add Performance
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add Performance Record</DialogTitle>
                    <DialogDescription>
                      Record student performance for {selectedClass.name}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label htmlFor="student">Student</Label>
                      <select
                        id="student"
                        className="w-full rounded-md border border-input bg-background px-3 py-2"
                        value={selectedStudentId}
                        onChange={(e) => setSelectedStudentId(e.target.value)}
                        disabled={isAddingPerformance}
                      >
                        <option value="">Select a student</option>
                        {students.map((student) => (
                          <option key={student.id} value={student.id}>
                            {student.full_name} ({student.usn})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="subject">Subject</Label>
                      <Input
                        id="subject"
                        placeholder="e.g., Data Structures"
                        value={performanceData.subject}
                        onChange={(e) => setPerformanceData({ ...performanceData, subject: e.target.value })}
                        disabled={isAddingPerformance}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="marks">Marks (0-100)</Label>
                        <Input
                          id="marks"
                          type="number"
                          min="0"
                          max="100"
                          placeholder="85"
                          value={performanceData.marks}
                          onChange={(e) => setPerformanceData({ ...performanceData, marks: e.target.value })}
                          disabled={isAddingPerformance}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="attendance">Attendance (%)</Label>
                        <Input
                          id="attendance"
                          type="number"
                          min="0"
                          max="100"
                          step="0.1"
                          placeholder="92.5"
                          value={performanceData.attendance}
                          onChange={(e) => setPerformanceData({ ...performanceData, attendance: e.target.value })}
                          disabled={isAddingPerformance}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="remarks">Remarks (Optional)</Label>
                      <Textarea
                        id="remarks"
                        placeholder="Any additional comments..."
                        value={performanceData.remarks}
                        onChange={(e) => setPerformanceData({ ...performanceData, remarks: e.target.value })}
                        disabled={isAddingPerformance}
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button onClick={handleAddPerformance} disabled={isAddingPerformance}>
                      {isAddingPerformance ? "Adding..." : "Add Record"}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Classes</CardTitle>
              <BookOpen className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{classes.length}</div>
              <p className="text-xs text-muted-foreground">Active courses</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Students</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {classes.reduce((sum, cls) => sum + cls.studentCount, 0)}
              </div>
              <p className="text-xs text-muted-foreground">Across all classes</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Current Class</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{selectedClass?.studentCount || 0}</div>
              <p className="text-xs text-muted-foreground">Students enrolled</p>
            </CardContent>
          </Card>
        </div>

        {classes.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16">
              <BookOpen className="w-16 h-16 text-muted-foreground mb-4" />
              <h3 className="text-xl font-semibold mb-2">No Classes Yet</h3>
              <p className="text-muted-foreground mb-4 text-center">
                Create your first class to start managing students
              </p>
              <Button onClick={() => setCreateClassOpen(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Create Class
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Class Selector */}
            <div className="flex gap-2 overflow-x-auto pb-2">
              {classes.map((cls) => (
                <Button
                  key={cls.id}
                  variant={selectedClass?.id === cls.id ? "default" : "outline"}
                  onClick={() => setSelectedClass(cls)}
                  className="whitespace-nowrap"
                >
                  {cls.name} ({cls.studentCount})
                </Button>
              ))}
            </div>

            {selectedClass && (
              <Card>
                <CardHeader>
                  <CardTitle>{selectedClass.name}</CardTitle>
                  <CardDescription>
                    {selectedClass.studentCount} student{selectedClass.studentCount !== 1 ? "s" : ""} enrolled
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {students.length === 0 ? (
                    <p className="text-center text-muted-foreground py-8">
                      No students enrolled in this class yet. Students need to be enrolled by an administrator.
                    </p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>USN</TableHead>
                          <TableHead>Name</TableHead>
                          <TableHead>Class</TableHead>
                          <TableHead>Department</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {students.map((student) => (
                          <TableRow key={student.id}>
                            <TableCell className="font-medium">{student.usn}</TableCell>
                            <TableCell>{student.full_name}</TableCell>
                            <TableCell>{student.class}</TableCell>
                            <TableCell>{student.department}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
};

export default TeacherDashboard;
